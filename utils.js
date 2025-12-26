import crypto from 'crypto';

export function generateId() {
  return crypto.randomUUID();
}

export function createMessage(type, data) {
  return JSON.stringify({ type, data, timestamp: Date.now() });
}

export function parseMessage(message) {
  try {
    return JSON.parse(message);
  } catch (error) {
    return null;
  }
}

export function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function calculateBackoff(attempt, baseDelay = 1000, maxDelay = 30000) {
  const delay = Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
  const jitter = Math.random() * 0.3 * delay;
  return Math.floor(delay + jitter);
}
