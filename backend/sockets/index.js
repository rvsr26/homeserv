const logger = require('../config/logger');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const Worker = require('../models/Worker');

const initSocketHandlers = (io) => {
  // Global socket auth middleware
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];
    if (!token) return next(new Error('Authentication required'));
    try {
      const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
      socket.userId = decoded.id;
      socket.actorType = decoded.actorType;
      socket.userRole = decoded.role;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', async (socket) => {
    const { userId, actorType } = socket;
    logger.info(`🔌 ${actorType} connected: ${userId} [${socket.id}]`);

    // Join personal room
    if (actorType === 'worker') {
      socket.join(`worker_${userId}`);
      await Worker.findByIdAndUpdate(userId, { isOnline: true });
    } else {
      socket.join(`user_${userId}`);
    }

    // ─── Join a booking room ───────────────────────────────────
    socket.on('join_booking', (bookingId) => {
      socket.join(`booking_${bookingId}`);
      logger.info(`${actorType} ${userId} joined booking room: ${bookingId}`);
    });

    socket.on('leave_booking', (bookingId) => {
      socket.leave(`booking_${bookingId}`);
    });

    // ─── Worker location update ────────────────────────────────
    socket.on('worker_location', async ({ lat, lng, bookingId }) => {
      if (actorType !== 'worker') return;

      await Worker.findByIdAndUpdate(userId, {
        location: { type: 'Point', coordinates: [parseFloat(lng), parseFloat(lat)] },
        lastSeen: new Date(),
      });

      // Broadcast to booking room
      if (bookingId) {
        socket.to(`booking_${bookingId}`).emit('worker_location_update', {
          workerId: userId,
          lat: parseFloat(lat),
          lng: parseFloat(lng),
          timestamp: new Date(),
        });
      }
    });

    // ─── In-app chat ───────────────────────────────────────────
    socket.on('chat_message', ({ bookingId, message, senderType }) => {
      const payload = {
        bookingId,
        message,
        senderType,
        senderId: userId,
        timestamp: new Date(),
      };
      // Broadcast to all in booking room except sender
      socket.to(`booking_${bookingId}`).emit('chat_message', payload);
      // Echo back to sender for confirmation
      socket.emit('chat_message_sent', payload);
    });

    // ─── Typing indicator ──────────────────────────────────────
    socket.on('typing', ({ bookingId, isTyping }) => {
      socket.to(`booking_${bookingId}`).emit('typing', { senderId: userId, isTyping });
    });

    // ─── Disconnect ────────────────────────────────────────────
    socket.on('disconnect', async () => {
      logger.info(`🔌 ${actorType} disconnected: ${userId}`);
      if (actorType === 'worker') {
        await Worker.findByIdAndUpdate(userId, { isOnline: false, lastSeen: new Date() });
      }
    });
  });
};

/**
 * Initialize a Socket.IO server attached to an HTTP server and register handlers.
 */
const initSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:3000',
      credentials: true,
    },
  });
  initSocketHandlers(io);
  return io;
};

initSocketHandlers.initSocket = initSocket;
module.exports = initSocketHandlers;
