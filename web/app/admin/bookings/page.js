'use client';
import { useState, useEffect } from 'react';
import styles from '../admin.module.css';
import toast from 'react-hot-toast';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function BookingManagement() {
  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    fetchBookings();
  }, [statusFilter, page]);

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API}/admin/bookings?status=${statusFilter}&page=${page}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const json = await res.json();
      if (json.success) {
        setBookings(json.data);
        setTotal(json.total);
      }
    } catch (err) {
      toast.error('Failed to load bookings');
    } finally {
      setLoading(false);
    }
  };

  const formatPrice = (paise) => `₹${Math.floor(paise / 100)}`;
  const formatDate = (date) => new Date(date).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  return (
    <div className={styles.bookingsPage}>
      <div className={styles.filterBar}>
        <div className={styles.tabs}>
          <button className={`${styles.tab} ${statusFilter === '' ? styles.tabActive : ''}`} onClick={() => setStatusFilter('')}>All</button>
          {['pending', 'accepted', 'in_progress', 'completed', 'cancelled', 'disputed'].map(s => (
            <button 
              key={s} 
              className={`${styles.tab} ${statusFilter === s ? styles.tabActive : ''}`}
              onClick={() => setStatusFilter(s)}
            >
              {s.charAt(0).toUpperCase() + s.slice(1).replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      <div className={`card ${styles.tableCard}`}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Booking ID</th>
              <th>Customer</th>
              <th>Service</th>
              <th>Provider</th>
              <th>Scheduled At</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="8" className="text-center" style={{ padding: '40px' }}><span className="spinner" /></td></tr>
            ) : bookings.length === 0 ? (
              <tr><td colSpan="8" className="text-center" style={{ padding: '40px' }}>No bookings found</td></tr>
            ) : (
              bookings.map(b => (
                <tr key={b._id}>
                  <td><code className={styles.code}>{b._id.slice(-6).toUpperCase()}</code></td>
                  <td>
                    <div className={styles.cellUser}>
                      <strong>{b.userId?.name}</strong>
                      <span>{b.userId?.phone}</span>
                    </div>
                  </td>
                  <td>{b.serviceId?.name || b.serviceName}</td>
                  <td>{b.workerId ? b.workerId.name : <span className={styles.unassigned}>Unassigned</span>}</td>
                  <td>{formatDate(b.scheduledAt)}</td>
                  <td><strong>{formatPrice(b.totalAmount)}</strong></td>
                  <td>
                    <span className={`badge badge-${getStatusColor(b.status)}`}>
                      {b.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td>
                    <div className={styles.tableActions}>
                      <button className={styles.iconBtnSmall} title="View Details">👁️</button>
                      {b.status !== 'disputed' && <button className={styles.iconBtnSmall} title="Mark Dispute" onClick={() => toast.success('Dispute marked')}>⚠️</button>}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        
        {/* Pagination */}
        <div className={styles.pagination}>
          <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="btn btn-ghost btn-sm">Previous</button>
          <span>Page {page} of {Math.ceil(total / 20) || 1}</span>
          <button disabled={page >= Math.ceil(total / 20)} onClick={() => setPage(p => p + 1)} className="btn btn-ghost btn-sm">Next</button>
        </div>
      </div>
    </div>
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
