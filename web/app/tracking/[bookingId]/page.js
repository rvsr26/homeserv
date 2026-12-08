'use client';
import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import Navbar from '../../../components/Navbar';
import styles from './page.module.css';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000';

const STATUS_STEPS = ['pending', 'accepted', 'en_route', 'arrived', 'in_progress', 'completed'];
const STATUS_LABELS = {
  pending: 'Finding Provider',
  accepted: 'Provider Found',
  en_route: 'Provider En Route',
  arrived: 'Provider Arrived',
  in_progress: 'Work In Progress',
  completed: 'Completed ✅',
  cancelled: 'Cancelled',
  disputed: 'Disputed',
};

export default function TrackingPage() {
  const { bookingId } = useParams();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [socketConnected, setSocketConnected] = useState(false);
  const [workerLoc, setWorkerLoc] = useState(null);
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [socket, setSocket] = useState(null);
  const mapRef = useRef(null);
  const router = useRouter();

  const fetchBooking = (token) => {
    fetch(`${API}/bookings/${bookingId}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(d => {
        if (d.success) {
          setBooking(d.data);
          setError('');
        } else {
          setError(d.message || 'Booking not found');
        }
      })
      .catch(() => setError('Failed to connect to server'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) { router.push('/auth/login'); return; }

    fetchBooking(token);

    const s = io(SOCKET_URL, { auth: { token } });
    setSocket(s);
    s.on('connect', () => {
      setSocketConnected(true);
      s.emit('join_booking', bookingId);
    });
    s.on('disconnect', () => setSocketConnected(false));

    s.on('booking_accepted', () => fetchBooking(token));
    s.on('status_change', ({ status }) => setBooking(b => (b ? { ...b, status } : b)));
    s.on('worker_location_update', ({ lat, lng }) => setWorkerLoc({ lat, lng }));
    s.on('booking_completed', () => setBooking(b => (b ? { ...b, status: 'completed' } : b)));
    s.on('booking_cancelled', () => setBooking(b => (b ? { ...b, status: 'cancelled' } : b)));
    s.on('chat_message', msg => setMessages(m => [...m, msg]));

    return () => s.disconnect();
  }, [bookingId]);

  const sendMessage = () => {
    if (!chatInput.trim() || !socket) return;
    const msg = { bookingId, message: chatInput, senderType: 'user' };
    socket.emit('chat_message', msg);
    setMessages(m => [...m, { ...msg, senderId: 'me', timestamp: new Date() }]);
    setChatInput('');
  };

  const handleCancel = async () => {
    const token = localStorage.getItem('accessToken');
    try {
      const res = await fetch(`${API}/bookings/${bookingId}/cancel`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ reason: 'Cancelled from tracking view' }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      toast.success('Booking cancelled');
      fetchBooking(token);
    } catch (err) {
      toast.error(err.message || 'Failed to cancel booking');
    }
  };

  const statusIndex = STATUS_STEPS.indexOf(booking?.status || 'pending');

  return (
    <>
      <Navbar />
      <main className={styles.main}>
        <div className="container">
          {loading ? (
            <div className={styles.loading}><div className="spinner" /><p>Loading your booking...</p></div>
          ) : error || !booking ? (
            <div className="card" style={{ padding: '48px', textAlign: 'center', maxWidth: '520px', margin: '40px auto' }}>
              <h2>Unable to load booking</h2>
              <p style={{ color: 'var(--text-secondary)', margin: '12px 0 24px' }}>{error || 'Booking not found'}</p>
              <Link href="/dashboard" className="btn btn-primary">Back to Dashboard</Link>
            </div>
          ) : (
            <div className={styles.layout}>
              <div className={styles.left}>
                <div className={styles.statusCard}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <h2>{STATUS_LABELS[booking.status] || booking.status}</h2>
                    <span className={`badge ${socketConnected ? 'badge-success' : 'badge-warning'}`}>
                      {socketConnected ? '● Live' : 'Connecting...'}
                    </span>
                  </div>
                  {booking.workerId && (
                    <div className={styles.workerInfo}>
                      <div className={styles.workerAvatar}>{booking.workerId?.name?.[0] || 'W'}</div>
                      <div>
                        <div className={styles.workerName}>{booking.workerId?.name}</div>
                        <div className={styles.workerMeta}>⭐ {booking.workerId?.rating || 0} · {booking.workerId?.phone}</div>
                      </div>
                      <a href={`tel:${booking.workerId?.phone}`} className="btn btn-outline btn-sm">📞 Call</a>
                    </div>
                  )}
                  {!['cancelled', 'disputed'].includes(booking.status) && (
                    <div className={styles.progressBar}>
                      {STATUS_STEPS.slice(0, -1).map((s, i) => (
                        <div key={s} className={`${styles.progStep} ${i <= statusIndex ? styles.progDone : ''}`}>
                          <div className={styles.progDot} />
                          <span className={styles.progLabel}>{STATUS_LABELS[s]}</span>
                          {i < STATUS_STEPS.length - 2 && <div className={styles.progLine} />}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className={styles.mapCard} ref={mapRef}>
                  <div className={styles.mapPlaceholder}>
                    <div className={styles.mapGrid} />
                    <div className={styles.mapCenter}>
                      <div className={styles.mapPin}>📍</div>
                      {workerLoc && <div className={styles.workerPin}>🚗</div>}
                      <p className={styles.mapNote}>
                        {workerLoc
                          ? `Provider at ${workerLoc.lat.toFixed(4)}°N, ${workerLoc.lng.toFixed(4)}°E`
                          : 'Waiting for live provider coordinates via Socket.IO...'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className={styles.infoCard}>
                  <div className={styles.infoRow}><span>Booking #</span><strong>{booking.bookingNumber}</strong></div>
                  <div className={styles.infoRow}><span>Service</span><strong>{booking.serviceName}</strong></div>
                  <div className={styles.infoRow}><span>Scheduled</span><strong>{new Date(booking.scheduledAt).toLocaleString()}</strong></div>
                  <div className={styles.infoRow}><span>Amount</span><strong>₹{Math.floor((booking.totalAmount || 0) / 100)}</strong></div>
                  {booking.completionOtp && booking.status !== 'completed' && booking.status !== 'cancelled' && (
                    <div className={styles.infoRow}><span>Service Completion OTP</span><strong style={{ color: '#A78BFA' }}>{booking.completionOtp}</strong></div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  {booking.status === 'completed' && !booking.isReviewed && (
                    <button className="btn btn-primary" onClick={() => router.push(`/review/${bookingId}`)}>
                      ⭐ Rate Your Experience
                    </button>
                  )}
                  {['pending', 'accepted', 'en_route'].includes(booking.status) && (
                    <button className="btn btn-outline" onClick={handleCancel}>Cancel Booking</button>
                  )}
                </div>
              </div>

              <div className={styles.right}>
                <div className={styles.chatCard}>
                  <div className={styles.chatHeader}>
                    <span>💬</span> Chat with Provider
                    {booking.status === 'accepted' && <span className={styles.onlineDot} />}
                  </div>
                  <div className={styles.chatMessages}>
                    {messages.length === 0 && (
                      <div className={styles.chatEmpty}>Messages will appear here</div>
                    )}
                    {messages.map((m, i) => (
                      <div key={i} className={`${styles.messageBubble} ${m.senderType === 'user' || m.senderId === 'me' ? styles.msgMe : styles.msgThem}`}>
                        <span>{m.message}</span>
                        <time>{new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
                      </div>
                    ))}
                  </div>
                  <div className={styles.chatInput}>
                    <input
                      type="text"
                      placeholder="Type a message..."
                      value={chatInput}
                      onChange={e => setChatInput(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && sendMessage()}
                      className={styles.chatTextInput}
                    />
                    <button onClick={sendMessage} className="btn btn-primary btn-sm">Send</button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
