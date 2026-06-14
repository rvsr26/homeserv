'use client';
import { useState, useEffect } from 'react';
import styles from './admin.module.css';
import toast from 'react-hot-toast';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function AdminOverview() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchOverview();
  }, []);

  const fetchOverview = async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API}/admin/dashboard`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const json = await res.json();
      if (json.success) {
        setData(json.data);
      } else {
        throw new Error(json.message);
      }
    } catch (err) {
      toast.error(err.message || 'Failed to load overview');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="flex-center" style={{ height: '50vh' }}><span className="spinner" /></div>;

  const stats = [
    { label: 'Total Revenue', value: `₹${Math.floor(data.totalRevenuePaise / 100)}`, icon: '💰', trend: '+12%', trendUp: true },
    { label: 'Active Users', value: data.totalUsers, icon: '👥', trend: '+5%', trendUp: true },
    { label: 'Pending Workers', value: data.pendingWorkerApprovals, icon: '👷', trend: 'High', trendUp: false },
    { label: 'Total Bookings', value: data.totalBookings, icon: '📅', trend: '+18%', trendUp: true },
  ];

  return (
    <div className={styles.overview}>
      {/* Stats Grid */}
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

      {/* Charts & Table row */}
      <div className={styles.dashboardRow}>
        <div className={`card ${styles.mainChart}`}>
          <div className={styles.cardHeader}>
            <h3>Revenue Growth</h3>
            <select className={styles.select}>
              <option>Last 30 Days</option>
              <option>Last 90 Days</option>
            </select>
          </div>
          <div className={styles.chartPlaceholder}>
            {/* Visual representation of a chart using CSS bars */}
            <div className={styles.bars}>
              {[40, 60, 45, 80, 55, 90, 70, 85, 60, 75, 50, 95].map((h, i) => (
                <div key={i} className={styles.bar} style={{ height: `${h}%` }}>
                  <div className={styles.tooltip}>₹{(h * 1234).toLocaleString()}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className={`card ${styles.recentActivity}`}>
          <div className={styles.cardHeader}>
            <h3>Recent Bookings</h3>
          </div>
          <div className={styles.activityList}>
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} className={styles.activityItem}>
                <div className={styles.activityDot} />
                <div className={styles.activityContent}>
                  <p><strong>User #{i * 123}</strong> booked <strong>AC Repair</strong></p>
                  <span>{i * 10} mins ago</span>
                </div>
                <span className={styles.activityAmount}>₹499</span>
              </div>
            ))}
          </div>
          <button className={styles.viewMoreBtn}>View All Activity</button>
        </div>
      </div>
    </div>
  );
}


// Update: optimization and refinement