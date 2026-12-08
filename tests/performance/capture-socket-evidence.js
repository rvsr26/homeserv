const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const ioClient = require('socket.io-client');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const initSocketHandlers = require('../../backend/sockets/index');
const { startTestInfrastructure, stopTestInfrastructure } = require('../performance/test-infra');

async function captureSocketEvidence() {
  console.log('=== Capturing Socket.io Real-Time Evidence ===');
  process.env.JWT_ACCESS_SECRET = 'audit_test_secret_777';
  const infra = await startTestInfrastructure();

  const app = express();
  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin: '*' } });
  initSocketHandlers(io);

  const PORT = 5092;
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  console.log(`Socket.io server listening on http://127.0.0.1:${PORT}`);

  const connections = 25;
  const sockets = [];
  let connectedCount = 0;
  let connectionErrors = 0;
  const latencies = [];
  const ackTimes = new Map();

  for (let i = 0; i < connections; i++) {
    const userId = `6600000000000000000000${(i + 1).toString().padStart(2, '0')}`;
    const token = jwt.sign(
      { id: userId, role: 'customer', actorType: 'customer' },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    const client = ioClient(`http://127.0.0.1:${PORT}`, {
      auth: { token },
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: 3,
    });

    client.on('connect', () => {
      connectedCount++;
      client.emit('join_booking', 'booking_audit_evidence_room');
    });

    client.on('connect_error', () => {
      connectionErrors++;
    });

    // Confirmation event with roundtrip measured via timestamp map
    client.on('chat_message_sent', (data) => {
      if (data && ackTimes.has(data.message)) {
        const start = ackTimes.get(data.message);
        latencies.push(Date.now() - start);
        ackTimes.delete(data.message);
      }
    });

    sockets.push(client);
  }

  // Stabilize connections
  await new Promise((r) => setTimeout(r, 2000));
  console.log(`Connections verified: ${connectedCount}/${connections} (Errors: ${connectionErrors})`);

  let messagesSent = 0;
  for (let m = 0; m < 50; m++) {
    const sender = sockets[m % sockets.length];
    if (sender && sender.connected) {
      messagesSent++;
      const msgId = `evidence_msg_${m}_${Date.now()}`;
      ackTimes.set(msgId, Date.now());
      sender.emit('chat_message', {
        bookingId: 'booking_audit_evidence_room',
        message: msgId,
        senderType: 'customer',
      });
      await new Promise((r) => setTimeout(r, 30));
    }
  }

  await new Promise((r) => setTimeout(r, 1000));

  sockets.forEach((s) => s.disconnect());
  await new Promise((resolve) => server.close(resolve));
  await stopTestInfrastructure();

  latencies.sort((a, b) => a - b);
  const avgLatency = latencies.length ? latencies.reduce((a, b) => a + b, 0) / latencies.length : 0;
  const p50 = latencies[Math.floor(latencies.length * 0.5)] || 0;
  const p95 = latencies[Math.floor(latencies.length * 0.95)] || 0;
  const p99 = latencies[Math.floor(latencies.length * 0.99)] || 0;

  const results = {
    totalAttempted: connections,
    connectedCount,
    connectionErrors,
    connectionSuccessRate: `${((connectedCount / connections) * 100).toFixed(2)}%`,
    messagesSent,
    deliveriesAcknowledged: latencies.length,
    deliverySuccessRate: `${((latencies.length / messagesSent) * 100).toFixed(2)}%`,
    avgLatencyMs: Number(avgLatency.toFixed(2)),
    p50LatencyMs: p50,
    p95LatencyMs: p95,
    p99LatencyMs: p99,
  };

  fs.writeFileSync('evidence/socketio/socketio-benchmark-evidence.json', JSON.stringify(results, null, 2));
  console.log('Socket.io Evidence Saved:', results);
}

captureSocketEvidence().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });

