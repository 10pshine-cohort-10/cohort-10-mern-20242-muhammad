'use strict';

const EventEmitter = require('events');
const logger = require('../config/logger');
const authService = require('../services/authService');

const emitter = new EventEmitter();
emitter.setMaxListeners(100);

/**
 * @typedef {Object} RealtimeSocket
 * @property {{ auth?: { token?: string, userId?: number|string }, query?: { userId?: number|string }, headers?: { cookie?: string } }} [handshake]
 * @property {{ userId?: number|string, exp?: number }} [user]
 * @property {(room: string) => void} join
 * @property {(event: string, listener: () => void) => void} [on]
 * @property {(close?: boolean) => void} [disconnect]
 */

/**
 * @typedef {Object} RealtimeIo
 * @property {(event: 'connection', callback: (socket: RealtimeSocket) => void) => void} [on]
 * @property {(room: string) => { emit: (event: string, payload: RealtimeEvent) => void }} [to]
 */

/** @typedef {{ event: string, userId: number, timestamp: string, data: object }} RealtimeEvent */

/** @type {RealtimeIo | null} */
let ioInstance = null;

/**
 * Extract a cookie value from a raw Cookie header string.
 * @param {string | undefined} cookieHeader
 * @param {string} name
 * @returns {string | null}
 */
function extractCookie(cookieHeader, name) {
  if (!cookieHeader || typeof cookieHeader !== 'string') return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const [rawKey, ...rest] = part.trim().split('=');
    if (rawKey === name) {
      try {
        return decodeURIComponent(rest.join('='));
      } catch {
        return null;
      }
    }
  }
  return null;
}

/**
 * Resolve an authenticated session from a Socket.IO connection.
 * Never trusts client-supplied userId handshake values without a verified JWT.
 * @param {RealtimeSocket} socket
 * @returns {{ userId: number, exp?: number } | null}
 */
function resolveAuthenticatedSession(socket) {
  if (socket.user?.userId !== undefined && typeof socket.user.exp === 'number') {
    const id = Number(socket.user.userId);
    if (Number.isSafeInteger(id) && id > 0) {
      return { userId: id, exp: socket.user.exp };
    }
  }

  try {
    const token =
      (typeof socket.handshake?.auth?.token === 'string' && socket.handshake.auth.token) ||
      extractCookie(socket.handshake?.headers?.cookie, 'token');
    if (!token) return null;

    const decoded = /** @type {{ userId?: number | string, exp?: number }} */ (authService.verifyToken(token));
    const id = Number(decoded?.userId);
    if (!Number.isSafeInteger(id) || id <= 0) return null;
    return {
      userId: id,
      exp: typeof decoded.exp === 'number' ? decoded.exp : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Get the room name for a specific user ID.
 * @param {number|string} userId
 * @returns {string}
 */
function getUserRoom(userId) {
  return `user:${userId}`;
}

/**
 * Attach a Socket.IO server instance (or mock in tests).
 * @param {RealtimeIo | null} io
 * @returns {void}
 */
function setIoInstance(io) {
  ioInstance = io;
  if (io && typeof io.on === 'function') {
    io.on('connection', (socket) => {
      const session = resolveAuthenticatedSession(socket);
      if (!session) {
        socket.disconnect?.(true);
        return;
      }

      if (session.exp !== undefined) {
        const remainingMs = session.exp * 1000 - Date.now();
        if (remainingMs <= 0) {
          socket.disconnect?.(true);
          return;
        }
        const timer = setTimeout(() => {
          socket.disconnect?.(true);
        }, Math.min(remainingMs, 2147483647));
        if (typeof timer.unref === 'function') timer.unref();
        socket.on?.('disconnect', () => clearTimeout(timer));
      }

      socket.join(getUserRoom(session.userId));
      logger.debug({ event: 'socket.connected', userId: session.userId }, 'Socket.IO client joined user room');
    });
  }
}

/**
 * Emit a real-time note event scoped strictly to the owning user.
 * Notification failures are logged and never fail committed persistence.
 * @param {number|string} userId
 * @param {'note:created'|'note:updated'|'note:deleted'} eventName
 * @param {object} payload
 * @returns {void}
 */
function emitNoteEvent(userId, eventName, payload) {
  if (!userId) return;
  const room = getUserRoom(userId);
  const eventData = {
    event: eventName,
    userId: Number(userId),
    timestamp: new Date().toISOString(),
    data: payload,
  };

  try {
    const listeners = /** @type {Array<(event: RealtimeEvent) => unknown>} */ (emitter.listeners(room));
    for (const listener of listeners) {
      try {
        const result = listener(eventData);
        if (result && typeof (/** @type {{ catch?: unknown }} */ (result)).catch === 'function') {
          /** @type {Promise<unknown>} */ (result).catch((/** @type {unknown} */ err) => {
            logger.warn({ err, eventName, userId }, 'Async realtime subscriber failed');
          });
        }
      } catch (err) {
        logger.warn({ err, eventName, userId }, 'Failed to emit realtime note event');
      }
    }

    if (ioInstance && typeof ioInstance.to === 'function') {
      ioInstance.to(room).emit(eventName, eventData);
    }
  } catch (err) {
    logger.warn({ err, eventName, userId }, 'Failed to emit realtime note event');
  }
}

/**
 * Subscribe a listener to a user's real-time note events.
 * @param {number|string} userId
 * @param {(event: RealtimeEvent) => void} listener
 * @returns {() => void} Unsubscribe function
 */
function subscribeUser(userId, listener) {
  const room = getUserRoom(userId);
  emitter.on(room, listener);
  return () => emitter.off(room, listener);
}

module.exports = {
  getUserRoom,
  setIoInstance,
  emitNoteEvent,
  subscribeUser,
};
