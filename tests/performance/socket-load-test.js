const io = require('socket.io-client');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_ACCESS_SECRET || 'your_jwt_access_secret_here';
const SERVER_URL = process.env.SOCKET_URL || 'http://localhost:5000';

async function runSocketBenchmark({ connections = 50, durationMs = 10000, messageIntervalMs = 200 } = {}) {
  console.log(`Starting Socket.io Benchmark: ${connections} concurrent connections, duration ${durationMs}ms...`);
  
  const sockets = [];
  let connectedCount = 0;
  let connectionErrors = 0;
  const latencies = [];
  let messagesSent = 0;
  let messagesReceived = 0;

  for (let i = 0; i < connections; i++) {
    const userId = `6600000000000000000000${(i + 1).toString().padStart(2, '0')}`;
    const token = jwt.sign(
      { id: userId, role: 'customer', actorType: 'customer' },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    const socket = io(SERVER_URL, {
      auth: { token },
      transports: ['websocket'],
      reconnection: false,
    });

    socket.on('connect', () => {
      connectedCount++;
      socket.emit('join_booking', 'booking_perf_test_123');
    });

    socket.on('connect_error', () => {
      connectionErrors++;
    });

    socket.on('chat_message', (data) => {
      messagesReceived++;
      if (data && data._clientSendTime) {
        const latency = Date.now() - data._clientSendTime;
        latencies.push(latency);
      }
    });

    socket.on('chat_message_sent', (data) => {
      if (data && data._clientSendTime) {
        const roundTrip = Date.now() - data._clientSendTime;
        latencies.push(roundTrip);
      }
    });

    sockets.push(socket);
  }

  // Allow connections to establish
  await new Promise((r) => setTimeout(r, 2000));

  console.log(`Active connections established: ${connectedCount}/${connections} (Errors: ${connectionErrors})`);

  // Send messages over duration
  const startTime = Date.now();
  const interval = setInterval(() => {
    if (Date.now() - startTime > durationMs) {
      clearInterval(interval);
      return;
    }
    const sender = sockets[Math.floor(Math.random() * sockets.length)];
    if (sender && sender.connected) {
      messagesSent++;
      sender.emit('chat_message', {
        bookingId: 'booking_perf_test_123',
        message: 'Benchmark latency ping',
        senderType: 'customer',
        _clientSendTime: Date.now(),
      });
    }
  }, messageIntervalMs);

  await new Promise((r) => setTimeout(r, durationMs + 1000));

  // Teardown
  sockets.forEach((s) => s.disconnect());

  latencies.sort((a, b) => a - b);
  const avgLatency = latencies.length ? latencies.reduce((a, b) => a + b, 0) / latencies.length : 0;
  const p50 = latencies[Math.floor(latencies.length * 0.5)] || 0;
  const p95 = latencies[Math.floor(latencies.length * 0.95)] || 0;
  const p99 = latencies[Math.floor(latencies.length * 0.99)] || 0;

  const results = {
    totalAttempted: connections,
    connectedCount,
    connectionErrors,
    connectionSuccessRate: ((connectedCount / connections) * 100).toFixed(2) + '%',
    messagesSent,
    latenciesMeasured: latencies.length,
    avgLatencyMs: avgLatency.toFixed(2),
    p50LatencyMs: p50,
    p95LatencyMs: p95,
    p99LatencyMs: p99,
  };

  console.log('Socket.io Load Test Results:', results);
  return results;
}

if (require.main === module) {
  runSocketBenchmark()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = { runSocketBenchmark };

