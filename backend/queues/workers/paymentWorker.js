const { Worker } = require('bullmq');
const Razorpay = require('razorpay');
const { connection } = require('../index');
const Booking = require('../../models/Booking');
const WalletTransaction = require('../../models/WalletTransaction');
const { enqueue } = require('../index');
const logger = require('../../config/logger');
const { metrics } = require('../../config/metrics');

const rzp = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const paymentWorker = new Worker('payments', async (job) => {
  const { name } = job;

  if (name === 'reconcile-payment') {
    return await reconcilePayment(job);
  }

  if (name === 'process-refund') {
    return await processRefund(job);
  }

  throw new Error(`Unknown payment job type: ${name}`);
}, {
  connection,
  concurrency: 3, // Keep low — Razorpay rate limits
});

async function reconcilePayment(job) {
  const { bookingId, razorpayOrderId } = job.data;
  logger.info(`[PaymentWorker] Reconciling payment for booking ${bookingId}`);

  try {
    // Fetch payment from Razorpay
    const payments = await rzp.orders.fetchPayments(razorpayOrderId);
    const successfulPayment = payments.items?.find(p => p.status === 'captured');

    if (successfulPayment) {
      await Booking.findByIdAndUpdate(bookingId, {
        razorpayPaymentId: successfulPayment.id,
        refundStatus: 'none',
      });
      logger.info(`[PaymentWorker] Reconciliation success for booking ${bookingId}`);
    } else {
      logger.warn(`[PaymentWorker] No captured payment found for booking ${bookingId}`);
      metrics.paymentFailures.inc();
    }
  } catch (err) {
    metrics.paymentFailures.inc();
    throw err; // Trigger retry
  }
}

async function processRefund(job) {
  const { bookingId, refundAmount, reason } = job.data;
  logger.info(`[PaymentWorker] Processing refund for booking ${bookingId}: ₹${refundAmount / 100}`);

  const booking = await Booking.findById(bookingId);
  if (!booking?.razorpayPaymentId) {
    throw new Error(`No payment ID for booking ${bookingId}`);
  }

  try {
    const refund = await rzp.payments.refund(booking.razorpayPaymentId, {
      amount: refundAmount,
      notes: { reason, bookingId: bookingId.toString() },
    });

    await Booking.findByIdAndUpdate(bookingId, {
      razorpayRefundId: refund.id,
      refundStatus: 'processed',
      refundAmount,
    });

    await WalletTransaction.create({
      userId: booking.userId,
      bookingId: booking._id,
      amount: refundAmount,
      type: 'refund',
      description: `Refund for booking ${booking.bookingNumber}`,
      razorpayRefundId: refund.id,
    });

    // Notify user about refund
    await enqueue.notification({
      recipientId: booking.userId.toString(),
      recipientType: 'user',
      title: 'Refund Processed ✅',
      body: `₹${refundAmount / 100} has been refunded for booking ${booking.bookingNumber}`,
      type: 'payment_success',
      data: { bookingId: booking._id, refundAmount },
    });

    return { refundId: refund.id };
  } catch (err) {
    await Booking.findByIdAndUpdate(bookingId, { refundStatus: 'failed' });
    metrics.paymentFailures.inc();
    throw err; // Trigger retry
  }
}

paymentWorker.on('failed', (job, err) => {
  logger.error(`[PaymentWorker] Job ${job?.id} (${job?.name}) failed: ${err.message}`);
});

module.exports = paymentWorker;


// Update: optimization and refinement