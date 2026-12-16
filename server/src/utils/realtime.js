'use strict';

const EventEmitter = require('events');
const logger = require('../config/logger');

const emitter = new EventEmitter();
emitter.setMaxListeners(100);

/**
 * @typedef {Object} RealtimeSocket
 * @property {{ auth?: { userId?: number|string }, query?: { userId?: number|string } }} [handshake]
 * @property {(room: string) => void} join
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
      const userId = socket.handshake?.auth?.userId || socket.handshake?.query?.userId;
      if (userId) {
        socket.join(getUserRoom(userId));
        logger.debug({ event: 'socket.connected', userId }, 'Socket.IO client joined user room');
      }
    });
  }
}

/**
 * Emit a real-time note event scoped strictly to the owning user.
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

  emitter.emit(room, eventData);

  if (ioInstance && typeof ioInstance.to === 'function') {
    ioInstance.to(room).emit(eventName, eventData);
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
