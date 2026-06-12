'use client';
import { useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import Navbar from '../../../components/Navbar';
import styles from './page.module.css';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
const RAZORPAY_KEY = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;

const STEPS = ['Location', 'Schedule', 'Confirm & Pay'];

export default function BookPage() {
  const params = useSearchParams();
  const router = useRouter();
  const serviceSlug = params.get('service') || 'electrician';
  const tierIdx = parseInt(params.get('tier') || '0');

  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    address: { line1: '', city: '', pincode: '', location: { type: 'Point', coordinates: [0, 0] } },
    scheduledAt: '',
    isImmediate: false,
    problemDescription: '',
  });

  const detectLocation = () => {
    if (!navigator.geolocation) { toast.error('Geolocation not supported'); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        setForm(f => ({ ...f, address: { ...f.address, location: { type: 'Point', coordinates: [lng, lat] } } }));
        toast.success('Location detected! 📍');
      },
      () => toast.error('Could not get location')
    );
  };

  const handleBook = async () => {
    const token = localStorage.getItem('accessToken');
    if (!token) { toast.error('Please login first'); router.push('/auth/login'); return; }
    setLoading(true);
    try {
      // 1. Create booking
      const bookRes = await fetch(`${API}/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...form, scheduledAt: form.isImmediate ? new Date().toISOString() : form.scheduledAt }),
      });
      const bookData = await bookRes.json();
      if (!bookData.success) throw new Error(bookData.message);

      const bookingId = bookData.data._id;

      // 2. Create payment order
      const orderRes = await fetch(`${API}/payments/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ bookingId }),
      });
      const orderData = await orderRes.json();
      if (!orderData.success) throw new Error(orderData.message);

      // 3. Launch Razorpay
      const rzp = new window.Razorpay({
        key: orderData.data.keyId,
        amount: orderData.data.amount,
        currency: 'INR',
        name: 'homeserv',
        description: `Booking #${bookData.data.bookingNumber}`,
        order_id: orderData.data.orderId,
        handler: async (response) => {
          await fetch(`${API}/payments/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ ...response, bookingId }),
          });
          toast.success('Booking confirmed! 🎉');
          router.push(`/tracking/${bookingId}`);
        },
        prefill: { name: 'Customer', contact: '' },
        theme: { color: '#7C3AED' },
        modal: { ondismiss: () => setLoading(false) },
      });
      rzp.open();
    } catch (err) {
      toast.error(err.message || 'Booking failed');
      setLoading(false);
    }
  };

  return (
    <>
      <Navbar />
      <script src="https://checkout.razorpay.com/v1/checkout.js" async />
      <main className={styles.main}>
        <div className="container">
          <div className={styles.header}>
            <h1>Book Service</h1>
            <p className={styles.subtitle}>
              {['electrician','plumber','ac-repair'].includes(serviceSlug) && serviceSlug.replace('-', ' ').replace(/\b\w/g, c => c.toUpperCase())}
            </p>
          </div>

          {/* Stepper */}
          <div className={styles.stepper}>
            {STEPS.map((s, i) => (
              <div key={s} className={`${styles.stepItem} ${i <= step ? styles.stepDone : ''} ${i === step ? styles.stepCurrent : ''}`}>
                <div className={styles.stepCircle}>{i < step ? '✓' : i + 1}</div>
                <span className={styles.stepLabel}>{s}</span>
                {i < STEPS.length - 1 && <div className={`${styles.stepLine} ${i < step ? styles.stepLineDone : ''}`} />}
              </div>
            ))}
          </div>

          <div className={styles.content}>
            {/* Step 0: Location */}
            {step === 0 && (
              <div className={styles.stepContent}>
                <h3>Where should we send the professional?</h3>
                <button onClick={detectLocation} className="btn btn-outline">
                  📍 Detect My Location
                </button>
                <div className={styles.grid2}>
                  <div className={styles.field}>
                    <label className="label">Address Line 1</label>
                    <input className="input" placeholder="House / Flat / Building" value={form.address.line1} onChange={e => setForm(f => ({ ...f, address: { ...f.address, line1: e.target.value } }))} />
                  </div>
                  <div className={styles.field}>
                    <label className="label">City</label>
                    <input className="input" placeholder="e.g. Mumbai" value={form.address.city} onChange={e => setForm(f => ({ ...f, address: { ...f.address, city: e.target.value } }))} />
                  </div>
                  <div className={styles.field}>
                    <label className="label">Pin Code</label>
                    <input className="input" placeholder="400001" value={form.address.pincode} onChange={e => setForm(f => ({ ...f, address: { ...f.address, pincode: e.target.value } }))} />
                  </div>
                </div>
                <button className="btn btn-primary" onClick={() => setStep(1)} disabled={!form.address.line1}>
                  Continue →
                </button>
              </div>
            )}

            {/* Step 1: Schedule */}
            {step === 1 && (
              <div className={styles.stepContent}>
                <h3>When do you need the service?</h3>
                <div className={styles.scheduleChoice}>
                  <button
                    className={`${styles.scheduleBtn} ${form.isImmediate ? styles.scheduleBtnActive : ''}`}
                    onClick={() => setForm(f => ({ ...f, isImmediate: true }))}
                  >
                    <span>⚡</span>
                    <div><strong>Right Now</strong><p>Professional arrives in ~20 min</p></div>
                  </button>
                  <button
                    className={`${styles.scheduleBtn} ${!form.isImmediate ? styles.scheduleBtnActive : ''}`}
                    onClick={() => setForm(f => ({ ...f, isImmediate: false }))}
                  >
                    <span>📅</span>
                    <div><strong>Schedule Later</strong><p>Pick your preferred time slot</p></div>
                  </button>
                </div>
                {!form.isImmediate && (
                  <div className={styles.field}>
                    <label className="label">Choose Date & Time</label>
                    <input type="datetime-local" className="input" value={form.scheduledAt} onChange={e => setForm(f => ({ ...f, scheduledAt: e.target.value }))} min={new Date().toISOString().slice(0, 16)} />
                  </div>
                )}
                <div className={styles.field}>
                  <label className="label">Describe Your Problem (Optional)</label>
                  <textarea className="input" rows={3} placeholder="e.g. My AC is not cooling even after turning on..." value={form.problemDescription} onChange={e => setForm(f => ({ ...f, problemDescription: e.target.value }))} />
                </div>
                <div className={styles.stepNav}>
                  <button className="btn btn-outline" onClick={() => setStep(0)}>← Back</button>
                  <button className="btn btn-primary" onClick={() => setStep(2)}>Continue →</button>
                </div>
              </div>
            )}

            {/* Step 2: Confirm */}
            {step === 2 && (
              <div className={styles.stepContent}>
                <h3>Confirm Your Booking</h3>
                <div className={styles.confirmCard}>
                  <div className={styles.confirmRow}><span>Service</span><strong>{serviceSlug.replace('-', ' ').replace(/\b\w/g, c => c.toUpperCase())}</strong></div>
                  <div className={styles.confirmRow}><span>Address</span><strong>{form.address.line1}, {form.address.city}</strong></div>
                  <div className={styles.confirmRow}><span>Timing</span><strong>{form.isImmediate ? 'Immediate (within 30 min)' : new Date(form.scheduledAt).toLocaleString()}</strong></div>
                  <div className={styles.divider} />
                  <div className={`${styles.confirmRow} ${styles.confirmTotal}`}><span>Total (incl. GST)</span><strong>₹XXX</strong></div>
                </div>
                <div className={styles.notices}>
                  <div className={styles.notice}>💳 Payment will be initiated via Razorpay after confirmation</div>
                  <div className={styles.notice}>🔒 Cancel for free within 1 hour of booking</div>
                </div>
                <div className={styles.stepNav}>
                  <button className="btn btn-outline" onClick={() => setStep(1)}>← Back</button>
                  <button className="btn btn-primary btn-lg" onClick={handleBook} disabled={loading}>
                    {loading ? <span className="spinner" /> : '✅ Confirm & Pay'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}

