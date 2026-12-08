'use client';
import { useState, useEffect } from 'react';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import toast from 'react-hot-toast';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function SubscriptionPage() {
  const [plans, setPlans] = useState({});
  const [mySub, setMySub] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    Promise.all([
      fetch(`${API}/subscriptions/plans`).then(r => r.json()),
      token ? fetch(`${API}/subscriptions/my`, { headers: { Authorization: `Bearer ${token}` } }).then(r => r.json()) : Promise.resolve({ success: false }),
    ])
      .then(([pJson, mJson]) => {
        if (pJson.success) setPlans(pJson.data || {});
        if (mJson.success) setMySub(mJson.data);
      })
      .catch(() => toast.error('Failed to load plans'))
      .finally(() => setLoading(false));
  }, []);

  const handleSubscribe = async (planKey) => {
    const token = localStorage.getItem('accessToken');
    if (!token) { toast.error('Please login first'); return; }
    try {
      const res = await fetch(`${API}/subscriptions/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ plan: planKey }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message);
      toast.success('Order initialized for Razorpay checkout');
    } catch {
      toast('Razorpay test credentials required in backend .env to process paid subscriptions.', { icon: 'ℹ️' });
    }
  };

  return (
    <>
      <Navbar />
      <main style={{ minHeight: '85vh', paddingTop: '120px', paddingBottom: '80px' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: '48px' }}>
            <h1 className="text-gradient">HomeServ Premium Plans</h1>
            <p style={{ color: 'var(--text-secondary)', marginTop: '8px' }}>
              Save on every booking with monthly memberships
            </p>
            {mySub && (
              <div className="badge badge-success" style={{ marginTop: '12px' }}>
                Active Plan: {mySub.plan?.toUpperCase()}
              </div>
            )}
          </div>

          {loading ? (
            <div className="flex-center" style={{ height: '30vh' }}><span className="spinner" /></div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px', maxWidth: '800px', margin: '0 auto' }}>
              {Object.entries(plans).map(([key, plan]) => (
                <div key={key} className="card" style={{ padding: '32px', display: 'grid', gap: '16px' }}>
                  <h2>{plan.name}</h2>
                  <div style={{ fontSize: '32px', fontWeight: 800 }}>₹{Math.floor(plan.price / 100)}<span style={{ fontSize: '14px', color: 'var(--text-muted)' }}>/mo</span></div>
                  <ul style={{ listStyle: 'none', display: 'grid', gap: '8px', color: 'var(--text-secondary)' }}>
                    {plan.features?.map(f => <li key={f}>✓ {f}</li>)}
                  </ul>
                  <button onClick={() => handleSubscribe(key)} className="btn btn-primary">
                    Choose {plan.name}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
