const express = require('express');
const mongoose = require('mongoose');
const Conversation = require('../models/Conversation');
const { askAi, isConfigured } = require('../lib/ai');

const router = express.Router();

const LANGUAGES = ['Arabic', 'English', 'German', 'Italian', 'Spanish'];
const MODES = ['learning', 'assistant'];
const MAX_MESSAGE_LENGTH = 1000;
const MAX_MESSAGES_PER_CONVERSATION = 200;

// The user id is a random id the browser creates for itself. It works like a private key for that
// browser's conversations, so every route checks that a conversation belongs to the caller.
const isValidUserId = (v) => typeof v === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(v);
const isValidObjectId = (v) => typeof v === 'string' && mongoose.isValidObjectId(v);

const callerId = (req) => req.get('x-client-id') || req.body?.userId || req.params?.userId;

function requireClient(req, res, next) {
  const id = callerId(req);
  if (!isValidUserId(id)) return res.status(400).json({ error: 'Invalid client id' });
  req.clientId = id;
  next();
}

async function loadOwned(req, res) {
  if (!isValidObjectId(req.params.conversationId)) {
    res.status(400).json({ error: 'Invalid conversation id' });
    return null;
  }
  const conversation = await Conversation.findById(req.params.conversationId);
  // Same answer for "missing" and "not yours" so ids cannot be probed.
  if (!conversation || conversation.userId !== req.clientId) {
    res.status(404).json({ error: 'Conversation not found' });
    return null;
  }
  return conversation;
}

const systemPrompt = (mode, language) =>
  mode === 'learning'
    ? `You are a friendly ${language} tutor. Always reply in ${language}. Keep replies short (2 to 4 sentences) and use plain text only, no markdown or asterisks. ` +
      `If the user's last message has a mistake, correct only the most important one and explain it briefly, ` +
      `then continue the conversation and end with a simple question so the user keeps practicing.`
    : `You are a friendly conversation partner. Always reply in ${language}. Keep replies natural and short ` +
      `(1 to 3 sentences), in plain text with no markdown, do not correct mistakes, and keep the conversation going with a follow-up question.`;

router.post('/send', requireClient, async (req, res) => {
  try {
    const { mode, language, message, conversationId } = req.body ?? {};

    if (!MODES.includes(mode) || !LANGUAGES.includes(language)) {
      return res.status(400).json({ error: 'Invalid mode or language' });
    }
    if (typeof message !== 'string' || !message.trim() || message.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({ error: `Message must be 1 to ${MAX_MESSAGE_LENGTH} characters` });
    }
    if (!isConfigured()) {
      return res.status(503).json({ error: 'The AI is not configured on the server' });
    }

    let conversation = null;
    if (conversationId !== undefined && conversationId !== null) {
      if (!isValidObjectId(conversationId)) return res.status(400).json({ error: 'Invalid conversation id' });
      conversation = await Conversation.findById(conversationId);
      if (!conversation || conversation.userId !== req.clientId) {
        return res.status(404).json({ error: 'Conversation not found' });
      }
      if (conversation.mode !== mode || conversation.language !== language) {
        return res.status(400).json({ error: 'Conversation does not match this mode and language' });
      }
    } else {
      conversation = new Conversation({
        userId: req.clientId,
        mode,
        language,
        title: `${mode === 'learning' ? 'Learning' : 'Chat'} in ${language}`,
      });
    }

    if (conversation.messages.length >= MAX_MESSAGES_PER_CONVERSATION) {
      return res.status(400).json({ error: 'This conversation is full. Start a new one.' });
    }

    const context = conversation.messages.slice(-10).map((m) => ({ role: m.role, content: m.content }));
    const prompt = [
      { role: 'system', content: systemPrompt(mode, language) },
      ...context,
      { role: 'user', content: message.trim() },
    ];

    let answer;
    try {
      answer = await askAi(prompt, { temperature: mode === 'learning' ? 0.7 : 0.9 });
    } catch {
      // Nothing is saved when the AI fails, so the user can simply try again.
      return res.status(502).json({ error: 'The AI is not available right now. Please try again in a moment.' });
    }

    conversation.messages.push({ role: 'user', content: message.trim() });
    conversation.messages.push({ role: 'assistant', content: answer });
    await conversation.save();

    res.json({
      response: answer,
      conversationId: conversation._id,
      messageCount: conversation.messages.length,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('send failed:', error.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/conversation/:conversationId', requireClient, async (req, res) => {
  try {
    const conversation = await loadOwned(req, res);
    if (!conversation) return;
    res.json({
      conversationId: conversation._id,
      mode: conversation.mode,
      language: conversation.language,
      title: conversation.title,
      messages: conversation.messages.map((m) => ({ role: m.role, content: m.content, timestamp: m.timestamp })),
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
    });
  } catch (error) {
    console.error('get conversation failed:', error.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/conversations/:userId', requireClient, async (req, res) => {
  try {
    // The id in the URL must be the caller's own id.
    if (req.get('x-client-id') && req.get('x-client-id') !== req.params.userId) {
      return res.status(404).json({ error: 'Not found' });
    }
    const query = { userId: req.params.userId };
    if (MODES.includes(req.query.mode)) query.mode = req.query.mode;
    if (LANGUAGES.includes(req.query.language)) query.language = req.query.language;

    const conversations = await Conversation.find(query).sort({ updatedAt: -1 }).limit(20);
    res.json(
      conversations.map((c) => ({
        _id: c._id,
        mode: c.mode,
        language: c.language,
        title: c.title,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        messageCount: c.messages.length,
      }))
    );
  } catch (error) {
    console.error('list conversations failed:', error.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/conversation/:conversationId/title', requireClient, async (req, res) => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    if (title.length < 2 || title.length > 100) {
      return res.status(400).json({ error: 'Title must be 2 to 100 characters' });
    }
    const conversation = await loadOwned(req, res);
    if (!conversation) return;
    conversation.title = title;
    await conversation.save();
    res.json({ conversationId: conversation._id, title: conversation.title, updatedAt: conversation.updatedAt });
  } catch (error) {
    console.error('rename failed:', error.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/conversation/:conversationId', requireClient, async (req, res) => {
  try {
    const conversation = await loadOwned(req, res);
    if (!conversation) return;
    await conversation.deleteOne();
    res.json({ success: true, conversationId: req.params.conversationId });
  } catch (error) {
    console.error('delete failed:', error.message);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
