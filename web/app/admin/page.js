'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import styles from './admin.module.css';
import toast from 'react-hot-toast';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function AdminOverview() {
  const [data, setData] = useState(null);
  const [recentBookings, setRecentBookings] = useState([]);
  const [revenueSeries, setRevenueSeries] = useState([]);
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchOverview();
  }, [days]);

  const fetchOverview = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      const headers = { Authorization: `Bearer ${token}` };
      const [dashRes, bookRes, revRes] = await Promise.all([
        fetch(`${API}/admin/dashboard`, { headers }),
        fetch(`${API}/admin/bookings?limit=5`, { headers }),
        fetch(`${API}/admin/analytics/revenue?days=${days}`, { headers }),
      ]);
      const [dashJson, bookJson, revJson] = await Promise.all([dashRes.json(), bookRes.json(), revRes.json()]);

      if (!dashJson.success) throw new Error(dashJson.message || 'Failed to load overview');
      setData(dashJson.data);
      if (bookJson.success) setRecentBookings(bookJson.data || []);
      if (revJson.success) setRevenueSeries(revJson.data || []);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load overview');
      toast.error(err.message || 'Failed to load overview');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="flex-center" style={{ height: '50vh' }}><span className="spinner" /></div>;

  if (error || !data) {
    return (
      <div className="card" style={{ padding: '40px', textAlign: 'center' }}>
        <h3>Unable to load Admin Overview</h3>
        <p style={{ color: 'var(--text-secondary)', margin: '8px 0 20px' }}>{error}</p>
        <button className="btn btn-primary btn-sm" onClick={fetchOverview}>Retry</button>
      </div>
    );
  }

  const stats = [
    { label: 'Total Revenue', value: `₹${Math.floor((data.totalRevenuePaise || 0) / 100)}`, icon: '💰', trend: `${data.todayBookings || 0} today`, trendUp: true },
    { label: 'Active Users', value: data.totalUsers || 0, icon: '👥', trend: 'Verified', trendUp: true },
    { label: 'Pending Workers', value: data.pendingWorkerApprovals || 0, icon: '👷', trend: `${data.totalWorkers || 0} approved`, trendUp: (data.pendingWorkerApprovals || 0) === 0 },
    { label: 'Total Bookings', value: data.totalBookings || 0, icon: '📅', trend: 'All time', trendUp: true },
  ];

  const maxRev = Math.max(1, ...revenueSeries.map(r => r.revenue || 0));

  return (
    <div className={styles.overview}>
      <div className={styles.statsGrid}>
        {stats.map((stat, i) => (
          <div key={i} className={`card ${styles.statCard}`}>
            <div className={styles.statHeader}>
              <span className={styles.statIcon}>{stat.icon}</span>
              <span className={`${styles.trend} ${stat.trendUp ? styles.trendUp : styles.trendDown}`}>
                {stat.trend}
              </span>
            </div>
            <div className={styles.statBody}>
              <p className={styles.statLabel}>{stat.label}</p>
              <h3 className={styles.statValue}>{stat.value}</h3>
            </div>
          </div>
        ))}
      </div>

      <div className={styles.dashboardRow}>
        <div className={`card ${styles.mainChart}`}>
          <div className={styles.cardHeader}>
            <h3>Revenue Trend</h3>
            <select className={styles.select} value={days} onChange={e => setDays(Number(e.target.value))}>
              <option value={30}>Last 30 Days</option>
              <option value={90}>Last 90 Days</option>
            </select>
          </div>
          <div className={styles.chartPlaceholder}>
            {revenueSeries.length === 0 ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)' }}>
                No captured payment records in the last {days} days yet.
              </div>
            ) : (
              <div className={styles.bars}>
                {revenueSeries.slice(-12).map((point) => {
                  const pct = Math.max(12, Math.round(((point.revenue || 0) / maxRev) * 100));
                  return (
                    <div key={point._id} className={styles.bar} style={{ height: `${pct}%` }}>
                      <div className={styles.tooltip}>{point._id}: ₹{Math.floor((point.revenue || 0) / 100)}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className={`card ${styles.recentActivity}`}>
          <div className={styles.cardHeader}>
            <h3>Recent Bookings</h3>
          </div>
          <div className={styles.activityList}>
            {recentBookings.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', padding: '20px 0' }}>No bookings created yet.</p>
            ) : (
              recentBookings.map(b => (
                <div key={b._id} className={styles.activityItem}>
                  <div className={styles.activityDot} />
                  <div className={styles.activityContent}>
                    <p><strong>{b.userId?.name || 'Customer'}</strong> booked <strong>{b.serviceId?.name || b.serviceName}</strong></p>
                    <span>{new Date(b.createdAt).toLocaleString('en-IN')} • {b.status.replace('_', ' ')}</span>
                  </div>
                  <span className={styles.activityAmount}>₹{Math.floor((b.totalAmount || 0) / 100)}</span>
                </div>
              ))
            )}
          </div>
          <Link href="/admin/bookings" className={styles.viewMoreBtn} style={{ textAlign: 'center', display: 'block', textDecoration: 'none' }}>
            View All Activity
          </Link>
        </div>
      </div>
    </div>
  );
}
