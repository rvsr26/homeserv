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
  const [filter, setFilter] = useState('all');
  const [selectedBooking, setSelectedBooking] = useState(null);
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
    if (userData.role === 'worker') {
      router.push('/worker/dashboard');
      return;
    }
    setUser(userData);
    fetchDashboardData(token);
  }, []);

  const fetchDashboardData = async (token) => {
    try {
      const res = await fetch(`${API}/bookings/my?limit=50`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setBookings(data.data);
        const active = data.data.filter(b => !['completed', 'cancelled', 'disputed'].includes(b.status)).length;
        const completed = data.data.filter(b => b.status === 'completed').length;
        const totalSpent = data.data.reduce((acc, b) => (b.status === 'completed' ? acc + b.totalAmount : acc), 0);
        setStats({ active, completed, totalSpent });
      }
    } catch {
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async (bookingId) => {
    const token = localStorage.getItem('accessToken');
    try {
      const res = await fetch(`${API}/bookings/${bookingId}/cancel`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ reason: 'Cancelled by customer' }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      toast.success('Booking cancelled');
      setSelectedBooking(null);
      fetchDashboardData(token);
    } catch (err) {
      toast.error(err.message || 'Could not cancel booking');
    }
  };

  const formatPrice = (paise) => `₹${Math.floor((paise || 0) / 100)}`;
  const formatDate = (date) => new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  const filteredBookings = bookings.filter((b) => {
    if (filter === 'active') return !['completed', 'cancelled', 'disputed'].includes(b.status);
    if (filter === 'completed') return b.status === 'completed';
    if (filter === 'cancelled') return ['cancelled', 'disputed'].includes(b.status);
    return true;
  });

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
                <span className={styles.statValue}>{formatPrice(user?.walletBalance ?? user?.wallet ?? 0)}</span>
              </div>
            </div>
          </div>

          <section className={styles.section}>
            <div className="flex-between" style={{ marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
              <h2 className={styles.sectionTitle} style={{ marginBottom: 0 }}>Your Bookings</h2>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {['all', 'active', 'completed', 'cancelled'].map((f) => (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
                    className={`btn btn-sm ${filter === f ? 'btn-primary' : 'btn-outline'}`}
                  >
                    {f.charAt(0).toUpperCase() + f.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {filteredBookings.length === 0 ? (
              <div className={`card ${styles.emptyState}`}>
                <span className={styles.emptyIcon}>📅</span>
                <h3>No {filter !== 'all' ? filter : ''} bookings yet</h3>
                <p>Ready for your next professional service?</p>
                <Link href="/services" className="btn btn-outline btn-sm">Browse Services</Link>
              </div>
            ) : (
              <div className={styles.bookingList}>
                {filteredBookings.map(booking => (
                  <div key={booking._id} className={`card ${styles.bookingCard}`}>
                    <div className={styles.bookingInfo}>
                      <div className={styles.serviceIcon}>{booking.serviceId?.icon || '🛠️'}</div>
                      <div>
                        <h3>{booking.serviceName}</h3>
                        <p className={styles.bookingMeta}>
                          #{booking.bookingNumber} • {formatDate(booking.scheduledAt)} • {booking.pricingTierLabel || 'Standard'}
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
                      <button onClick={() => setSelectedBooking(booking)} className="btn btn-outline btn-sm">Details</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {selectedBooking && (
            <div
              onClick={() => setSelectedBooking(null)}
              style={{
                position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px',
              }}
            >
              <div
                onClick={e => e.stopPropagation()}
                className="card"
                style={{ maxWidth: '480px', width: '100%', padding: '28px', background: '#0f172a', border: '1px solid rgba(255,255,255,0.1)' }}
              >
                <h3 style={{ marginBottom: '16px' }}>Booking #{selectedBooking.bookingNumber}</h3>
                <div style={{ display: 'grid', gap: '10px', fontSize: '14px', color: 'var(--text-secondary)' }}>
                  <div><strong>Service:</strong> {selectedBooking.serviceName} ({selectedBooking.pricingTierLabel || 'Standard'})</div>
                  <div><strong>Status:</strong> {selectedBooking.status.replace('_', ' ')}</div>
                  <div><strong>Address:</strong> {selectedBooking.address?.line1}, {selectedBooking.address?.city}</div>
                  <div><strong>Total Amount:</strong> {formatPrice(selectedBooking.totalAmount)}</div>
                  {selectedBooking.completionOtp && (
                    <div><strong>Completion OTP:</strong> <code style={{ color: '#A78BFA', fontWeight: 700 }}>{selectedBooking.completionOtp}</code></div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '10px', marginTop: '24px', justifyContent: 'flex-end' }}>
                  {['pending', 'accepted', 'en_route'].includes(selectedBooking.status) && (
                    <button onClick={() => handleCancel(selectedBooking._id)} className="btn btn-outline btn-sm" style={{ borderColor: '#EF4444', color: '#EF4444' }}>
                      Cancel Booking
                    </button>
                  )}
                  <Link href={`/tracking/${selectedBooking._id}`} className="btn btn-primary btn-sm">Open Tracker</Link>
                  <button onClick={() => setSelectedBooking(null)} className="btn btn-ghost btn-sm">Close</button>
                </div>
              </div>
            </div>
          )}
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
