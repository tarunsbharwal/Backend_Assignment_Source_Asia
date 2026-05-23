import express from 'express';
import { rateLimitStore } from '../store.js';

const router = express.Router();

const WINDOW_SIZE_MS = 60000;
const MAX_REQUESTS_PER_WINDOW = 5;

function getCurrentWindow() {
  return Math.floor(Date.now() / WINDOW_SIZE_MS);
}

router.post('/request', (req, res) => {
  const { user_id, payload } = req.body;

  if (!user_id || typeof user_id !== 'string') {
    return res.status(400).json({ error: 'user_id is required and must be a non-empty string' });
  }

  // Payload is required
  if (payload === undefined) {
    return res.status(400).json({ error: 'payload is required' });
  }

  const currentWindow = getCurrentWindow();
  
  if (!rateLimitStore.has(user_id)) {
    rateLimitStore.set(user_id, {
      windowStart: currentWindow,
      acceptedCount: 0,
      rejectedCount: 0
    });
  }

  const userStats = rateLimitStore.get(user_id);

  // Reset if we are in a new window
  if (userStats.windowStart !== currentWindow) {
    userStats.windowStart = currentWindow;
    userStats.acceptedCount = 0;
  }

  // Check limits
  if (userStats.acceptedCount >= MAX_REQUESTS_PER_WINDOW) {
    userStats.rejectedCount++;
    return res.status(429).json({ error: 'Too Many Requests: Rate limit exceeded' });
  }

  // Accept request
  userStats.acceptedCount++;
  return res.status(201).json({ message: 'Request accepted' });
});

router.get('/stats', (req, res) => {
  const currentWindow = getCurrentWindow();
  const stats = {};

  for (const [userId, userStats] of rateLimitStore.entries()) {
    // If the window has passed, the "current" accepted count is effectively 0
    const acceptedInCurrentWindow = userStats.windowStart === currentWindow ? userStats.acceptedCount : 0;
    
    stats[userId] = {
      accepted_requests_current_window: acceptedInCurrentWindow,
      total_rejected_requests: userStats.rejectedCount
    };
  }

  return res.status(200).json(stats);
});

export default router;
