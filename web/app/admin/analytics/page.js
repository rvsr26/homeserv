'use client';
import { useState, useEffect } from 'react';
import styles from '../admin.module.css';
import toast from 'react-hot-toast';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function AdminAnalyticsPage() {
  const [topWorkers, setTopWorkers] = useState([]);
  const [cityStats, setCityStats] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    const headers = { Authorization: `Bearer ${token}` };
    Promise.all([
      fetch(`${API}/admin/analytics/top-workers`, { headers }).then(r => r.json()),
      fetch(`${API}/admin/analytics/revenue-by-city`, { headers }).then(r => r.json()),
    ])
      .then(([wJson, cJson]) => {
        if (wJson.success) setTopWorkers(wJson.data || []);
        if (cJson.success) setCityStats(cJson.data || []);
      })
      .catch(() => toast.error('Failed to load analytics'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex-center" style={{ height: '50vh' }}><span className="spinner" /></div>;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
      <div className={`card ${styles.tableCard}`} style={{ padding: '24px' }}>
        <h3 style={{ marginBottom: '16px' }}>Top Approved Workers</h3>
        {topWorkers.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No approved workers yet.</p>
        ) : (
          <table className={styles.table}>
            <thead><tr><th>Name</th><th>Rating</th><th>Jobs</th><th>Earnings</th></tr></thead>
            <tbody>
              {topWorkers.map(w => (
                <tr key={w._id}>
                  <td><strong>{w.name}</strong></td>
                  <td>⭐ {w.rating || 0}</td>
                  <td>{w.completedJobs || 0}</td>
                  <td>₹{Math.floor((w.totalEarnings || 0) / 100)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className={`card ${styles.tableCard}`} style={{ padding: '24px' }}>
        <h3 style={{ marginBottom: '16px' }}>Bookings & Revenue by City</h3>
        {cityStats.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No bookings recorded yet.</p>
        ) : (
          <table className={styles.table}>
            <thead><tr><th>City</th><th>Bookings</th><th>Total Amount</th></tr></thead>
            <tbody>
              {cityStats.map((c, idx) => (
                <tr key={idx}>
                  <td><strong>{c.city || 'Unspecified'}</strong></td>
                  <td>{c.count}</td>
                  <td>₹{Math.floor((c.totalRevenue || 0) / 100)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
