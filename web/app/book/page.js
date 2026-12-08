'use client';
import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import Navbar from '../../components/Navbar';
import styles from './page.module.css';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

const STEPS = ['Location', 'Schedule', 'Confirm & Pay'];

function BookContent() {
  const params = useSearchParams();
  const router = useRouter();
  const serviceSlug = params.get('service') || 'electrician';
  const tierIdx = parseInt(params.get('tier') || '0', 10);

  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [service, setService] = useState(null);
  const [promoCode, setPromoCode] = useState('');
  const [promoDiscount, setPromoDiscount] = useState(0);
  const [form, setForm] = useState({
    address: { line1: '', city: '', pincode: '', location: { type: 'Point', coordinates: [77.5946, 12.9716] } },
    scheduledAt: '',
    isImmediate: false,
    problemDescription: '',
  });

  useEffect(() => {
    fetch(`${API}/services/${serviceSlug}`)
      .then(r => r.json())
      .then(d => {
        if (d.success && d.data) setService(d.data);
      })
      .catch(() => {});
  }, [serviceSlug]);

  const selectedTier = service?.pricingTiers?.[tierIdx] || service?.pricingTiers?.[0];
  const rawBase = selectedTier?.basePrice || service?.basePrice || 0;
  const multiplier = form.isImmediate ? 1.25 : 1.0;
  const basePaise = Math.round(rawBase * multiplier);
  const taxablePaise = Math.max(0, basePaise - promoDiscount);
  const taxPaise = Math.round(taxablePaise * (service?.taxRate || 0.18));
  const totalPaise = taxablePaise + taxPaise;

  const formatPrice = (p) => `₹${Math.floor((p || 0) / 100)}`;

  const detectLocation = () => {
    if (!navigator.geolocation) { toast.error('Geolocation not supported'); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        setForm(f => ({ ...f, address: { ...f.address, location: { type: 'Point', coordinates: [lng, lat] } } }));
        toast.success('Location detected!');
      },
      () => toast.error('Could not get location — using default coordinates')
    );
  };

  const handleApplyPromo = async () => {
    if (!promoCode.trim() || !service) return;
    const token = localStorage.getItem('accessToken');
    if (!token) { toast.error('Login to apply promo codes'); return; }
    try {
      const res = await fetch(`${API}/promos/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          code: promoCode.trim().toUpperCase(),
          serviceId: service._id,
          amount: basePaise,
          city: form.address.city,
          category: service.category,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      setPromoDiscount(data.data.discount || 0);
      toast.success(`Promo applied: -${formatPrice(data.data.discount)}`);
    } catch (err) {
      setPromoDiscount(0);
      toast.error(err.message || 'Invalid promo code');
    }
  };

  const handleBook = async () => {
    const token = localStorage.getItem('accessToken');
    if (!token) { toast.error('Please login first'); router.push('/auth/login'); return; }
    if (!service?._id) { toast.error('Service details could not be loaded'); return; }

    setLoading(true);
    try {
      // 1. Create booking
      const bookRes = await fetch(`${API}/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          serviceId: service._id,
          pricingTierLabel: selectedTier?.label,
          address: form.address,
          scheduledAt: form.isImmediate ? new Date().toISOString() : new Date(form.scheduledAt).toISOString(),
          isImmediate: form.isImmediate,
          problemDescription: form.problemDescription,
          ...(promoDiscount > 0 && promoCode ? { promoCode: promoCode.trim() } : {}),
        }),
      });
      const bookData = await bookRes.json();
      if (!bookData.success) throw new Error(bookData.message);

      const bookingId = bookData.data._id;

      // 2. Create payment order via Razorpay
      try {
        const orderRes = await fetch(`${API}/payments/create-order`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ bookingId }),
        });
        const orderData = await orderRes.json();
        if (!orderData.success) throw new Error(orderData.message);

        if (typeof window !== 'undefined' && window.Razorpay) {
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
              toast.success('Booking confirmed!');
              router.push(`/tracking/${bookingId}`);
            },
            prefill: { name: 'Customer', contact: '' },
            theme: { color: '#7C3AED' },
            modal: { ondismiss: () => setLoading(false) },
          });
          rzp.open();
          return;
        }
      } catch (_payErr) {
        toast('Booking saved! Razorpay checkout unavailable with local placeholder keys — opening tracker.', { icon: 'ℹ️' });
      }

      router.push(`/tracking/${bookingId}`);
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
              {service?.name || serviceSlug.replace('-', ' ').replace(/\b\w/g, c => c.toUpperCase())}
              {selectedTier ? ` — ${selectedTier.label}` : ''}
            </p>
          </div>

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
            {step === 0 && (
              <div className={styles.stepContent}>
                <h3>Where should we send the professional?</h3>
                <button type="button" onClick={detectLocation} className="btn btn-outline">
                  📍 Detect My Location
                </button>
                <div className={styles.grid2}>
                  <div className={styles.field}>
                    <label className="label">Address Line 1 *</label>
                    <input className="input" placeholder="House / Flat / Building" value={form.address.line1} onChange={e => setForm(f => ({ ...f, address: { ...f.address, line1: e.target.value } }))} required />
                  </div>
                  <div className={styles.field}>
                    <label className="label">City *</label>
                    <input className="input" placeholder="e.g. Bangalore" value={form.address.city} onChange={e => setForm(f => ({ ...f, address: { ...f.address, city: e.target.value } }))} required />
                  </div>
                  <div className={styles.field}>
                    <label className="label">Pin Code</label>
                    <input className="input" placeholder="560001" value={form.address.pincode} onChange={e => setForm(f => ({ ...f, address: { ...f.address, pincode: e.target.value } }))} />
                  </div>
                </div>
                <button className="btn btn-primary" onClick={() => setStep(1)} disabled={!form.address.line1.trim()}>
                  Continue →
                </button>
              </div>
            )}

            {step === 1 && (
              <div className={styles.stepContent}>
                <h3>When do you need the service?</h3>
                <div className={styles.scheduleChoice}>
                  <button
                    type="button"
                    className={`${styles.scheduleBtn} ${form.isImmediate ? styles.scheduleBtnActive : ''}`}
                    onClick={() => setForm(f => ({ ...f, isImmediate: true }))}
                  >
                    <span>⚡</span>
                    <div><strong>Right Now (+25% surge)</strong><p>Auto-dispatch nearest provider</p></div>
                  </button>
                  <button
                    type="button"
                    className={`${styles.scheduleBtn} ${!form.isImmediate ? styles.scheduleBtnActive : ''}`}
                    onClick={() => setForm(f => ({ ...f, isImmediate: false }))}
                  >
                    <span>📅</span>
                    <div><strong>Schedule Later</strong><p>Pick your preferred time slot</p></div>
                  </button>
                </div>
                {!form.isImmediate && (
                  <div className={styles.field}>
                    <label className="label">Choose Date & Time *</label>
                    <input type="datetime-local" className="input" value={form.scheduledAt} onChange={e => setForm(f => ({ ...f, scheduledAt: e.target.value }))} min={new Date().toISOString().slice(0, 16)} />
                  </div>
                )}
                <div className={styles.field}>
                  <label className="label">Describe Your Problem (Optional)</label>
                  <textarea className="input" rows={3} placeholder="e.g. My AC is not cooling..." value={form.problemDescription} onChange={e => setForm(f => ({ ...f, problemDescription: e.target.value }))} />
                </div>
                <div className={styles.stepNav}>
                  <button className="btn btn-outline" onClick={() => setStep(0)}>← Back</button>
                  <button className="btn btn-primary" onClick={() => setStep(2)} disabled={!form.isImmediate && !form.scheduledAt}>
                    Continue →
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className={styles.stepContent}>
                <h3>Confirm Your Booking</h3>
                <div className={styles.confirmCard}>
                  <div className={styles.confirmRow}><span>Service</span><strong>{service?.name || serviceSlug}</strong></div>
                  {selectedTier && <div className={styles.confirmRow}><span>Plan Tier</span><strong>{selectedTier.label}</strong></div>}
                  <div className={styles.confirmRow}><span>Address</span><strong>{form.address.line1}{form.address.city ? `, ${form.address.city}` : ''}</strong></div>
                  <div className={styles.confirmRow}><span>Timing</span><strong>{form.isImmediate ? 'Immediate (Auto-dispatch)' : new Date(form.scheduledAt).toLocaleString()}</strong></div>
                  <div className={styles.confirmRow}><span>Base Amount</span><strong>{formatPrice(basePaise)}</strong></div>
                  {promoDiscount > 0 && <div className={styles.confirmRow}><span>Promo Discount</span><strong>-{formatPrice(promoDiscount)}</strong></div>}
                  <div className={styles.confirmRow}><span>GST (18%)</span><strong>{formatPrice(taxPaise)}</strong></div>
                  <div className={styles.divider} />
                  <div className={`${styles.confirmRow} ${styles.confirmTotal}`}>
                    <span>Estimated Total</span>
                    <strong>{service ? formatPrice(totalPaise) : 'Loading...'}</strong>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                  <input
                    className="input"
                    placeholder="Promo code (optional)"
                    value={promoCode}
                    onChange={e => setPromoCode(e.target.value)}
                  />
                  <button type="button" className="btn btn-outline" onClick={handleApplyPromo}>Apply</button>
                </div>

                <div className={styles.notices}>
                  <div className={styles.notice}>💳 Payment initiated via Razorpay (sandbox keys configurable in .env)</div>
                  <div className={styles.notice}>🔒 Cancel anytime before service starts</div>
                </div>
                <div className={styles.stepNav}>
                  <button className="btn btn-outline" onClick={() => setStep(1)}>← Back</button>
                  <button className="btn btn-primary btn-lg" onClick={handleBook} disabled={loading || !service}>
                    {loading ? <span className="spinner" /> : `Confirm Booking — ${formatPrice(totalPaise)}`}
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

export default function BookPage() {
  return (
    <Suspense fallback={<div className="flex-center" style={{ height: '100vh' }}><span className="spinner" /></div>}>
      <BookContent />
    </Suspense>
  );
}
