'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import styles from './dashboard.module.css';
import Link from 'next/link';
import toast from 'react-hot-toast';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function UserDashboard() {
  const [user, setUser] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [stats, setStats] = useState({ active: 0, completed: 0, totalSpent: 0 });
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    const token = localStorage.getItem('accessToken');
    
    if (!savedUser || !token) {
      router.push('/auth/login');
      return;
    }

    const userData = JSON.parse(savedUser);
    setUser(userData);

    fetchDashboardData(token);
  }, []);

  const fetchDashboardData = async (token) => {
    try {
      const res = await fetch(`${API}/bookings/my`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setBookings(data.data);
        
        // Calculate stats
        const active = data.data.filter(b => !['completed', 'cancelled', 'disputed'].includes(b.status)).length;
        const completed = data.data.filter(b => b.status === 'completed').length;
        const totalSpent = data.data.reduce((acc, b) => b.status === 'completed' ? acc + b.totalAmount : acc, 0);
        
        setStats({ active, completed, totalSpent });
      }
    } catch (err) {
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const formatPrice = (paise) => `₹${Math.floor(paise / 100)}`;
  const formatDate = (date) => new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  if (loading) return <div className="flex-center" style={{ height: '100vh' }}><span className="spinner" /></div>;

  return (
    <>
      <Navbar />
      <main className={styles.main}>
        <div className="container">
          <header className={styles.header}>
            <div>
              <h1 className="text-gradient">Welcome back, {user?.name}!</h1>
              <p className={styles.subtitle}>Manage your bookings and service requests</p>
            </div>
            <Link href="/services" className="btn btn-primary">Book New Service</Link>
          </header>

          {/* Stats Grid */}
          <div className={styles.statsGrid}>
            <div className={`card ${styles.statCard}`}>
              <span className={styles.statIcon}>🚀</span>
              <div className={styles.statInfo}>
                <span className={styles.statLabel}>Active Bookings</span>
                <span className={styles.statValue}>{stats.active}</span>
              </div>
            </div>
            <div className={`card ${styles.statCard}`}>
              <span className={styles.statIcon}>✅</span>
              <div className={styles.statInfo}>
                <span className={styles.statLabel}>Jobs Completed</span>
                <span className={styles.statValue}>{stats.completed}</span>
              </div>
            </div>
            <div className={`card ${styles.statCard}`}>
              <span className={styles.statIcon}>💳</span>
              <div className={styles.statInfo}>
                <span className={styles.statLabel}>Total Spent</span>
                <span className={styles.statValue}>{formatPrice(stats.totalSpent)}</span>
              </div>
            </div>
            <div className={`card ${styles.statCard}`}>
              <span className={styles.statIcon}>👛</span>
              <div className={styles.statInfo}>
                <span className={styles.statLabel}>Wallet Balance</span>
                <span className={styles.statValue}>{formatPrice(user?.wallet || 0)}</span>
              </div>
            </div>
          </div>

          {/* Bookings Section */}
          <section className={styles.section}>
            <div className="flex-between">
              <h2 className={styles.sectionTitle}>Recent Bookings</h2>
              <Link href="/bookings" className={styles.viewAll}>View All</Link>
            </div>

            {bookings.length === 0 ? (
              <div className={`card ${styles.emptyState}`}>
                <span className={styles.emptyIcon}>📅</span>
                <h3>No bookings yet</h3>
                <p>Ready for your first professional service?</p>
                <Link href="/services" className="btn btn-outline btn-sm">Browse Services</Link>
              </div>
            ) : (
              <div className={styles.bookingList}>
                {bookings.map(booking => (
                  <div key={booking._id} className={`card ${styles.bookingCard}`}>
                    <div className={styles.bookingInfo}>
                      <div className={styles.serviceIcon}>{booking.serviceId?.icon || '🛠️'}</div>
                      <div>
                        <h3>{booking.serviceName}</h3>
                        <p className={styles.bookingMeta}>
                          {formatDate(booking.scheduledAt)} • {booking.pricingTierLabel}
                        </p>
                      </div>
                    </div>
                    <div className={styles.bookingStatus}>
                      <span className={`badge badge-${getStatusColor(booking.status)}`}>
                        {booking.status.replace('_', ' ')}
                      </span>
                      <span className={styles.bookingPrice}>{formatPrice(booking.totalAmount)}</span>
                    </div>
                    <div className={styles.bookingActions}>
                      <Link href={`/tracking/${booking._id}`} className="btn btn-ghost btn-sm">Track</Link>
                      <button className="btn btn-outline btn-sm">Details</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}

function getStatusColor(status) {
  switch (status) {
    case 'pending': return 'warning';
    case 'accepted':
    case 'en_route':
    case 'arrived':
    case 'in_progress': return 'primary';
    case 'completed': return 'success';
    case 'cancelled':
    case 'disputed': return 'danger';
    default: return 'warning';
  }
}
