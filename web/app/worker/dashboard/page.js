'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import Navbar from '../../../components/Navbar';
import Footer from '../../../components/Footer';
import styles from '../../dashboard/dashboard.module.css';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function WorkerDashboard() {
  const [worker, setWorker] = useState(null);
  const [availableJobs, setAvailableJobs] = useState([]);
  const [myJobs, setMyJobs] = useState([]);
  const [otpInputs, setOtpInputs] = useState({});
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const loadWorkerData = async () => {
    const token = localStorage.getItem('accessToken');
    const saved = localStorage.getItem('user');
    if (!token || !saved) { router.push('/auth/login'); return; }

    const parsed = JSON.parse(saved);
    if (parsed.role !== 'worker') { router.push('/dashboard'); return; }

    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [meRes, availRes, myRes] = await Promise.all([
        fetch(`${API}/workers/me`, { headers }).then(r => r.json()),
        fetch(`${API}/bookings/available`, { headers }).then(r => r.json()),
        fetch(`${API}/bookings/my?limit=30`, { headers }).then(r => r.json()),
      ]);
      if (meRes.success) setWorker(meRes.data);
      if (availRes.success) setAvailableJobs(availRes.data || []);
      if (myRes.success) setMyJobs(myRes.data || []);
    } catch {
      toast.error('Failed to load provider dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadWorkerData(); }, []);

  const toggleAvailability = async () => {
    const token = localStorage.getItem('accessToken');
    const nextOnline = !worker?.isOnline;
    const sendToggle = async (coords) => {
      try {
        const res = await fetch(`${API}/workers/me/availability`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ isOnline: nextOnline, isAvailable: nextOnline, ...coords }),
        });
        const json = await res.json();
        if (!json.success) throw new Error(json.message);
        setWorker(w => ({ ...w, isOnline: json.data.isOnline, isAvailable: json.data.isAvailable }));
        toast.success(nextOnline ? 'You are now Online & Available' : 'You are now Offline');
      } catch (err) {
        toast.error(err.message || 'Could not update status');
      }
    };

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => sendToggle({ lng: pos.coords.longitude, lat: pos.coords.latitude }),
        () => sendToggle({ lng: 77.5946, lat: 12.9716 })
      );
    } else {
      sendToggle({ lng: 77.5946, lat: 12.9716 });
    }
  };

  const handleJobAction = async (bookingId, action, body = null) => {
    const token = localStorage.getItem('accessToken');
    try {
      const res = await fetch(`${API}/bookings/${bookingId}/${action}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message);
      toast.success(`Job updated (${action})`);
      loadWorkerData();
    } catch (err) {
      toast.error(err.message || `Action failed`);
    }
  };

  const formatPrice = (p) => `₹${Math.floor((p || 0) / 100)}`;

  if (loading) return <div className="flex-center" style={{ height: '100vh' }}><span className="spinner" /></div>;

  return (
    <>
      <Navbar />
      <main className={styles.main}>
        <div className="container">
          <header className={styles.header} style={{ flexWrap: 'wrap', gap: '16px' }}>
            <div>
              <h1 className="text-gradient">Provider Hub — {worker?.name}</h1>
              <p className={styles.subtitle}>Accept nearby jobs, update status, and track earnings</p>
            </div>
            <button onClick={toggleAvailability} className={`btn ${worker?.isOnline ? 'btn-primary' : 'btn-outline'}`}>
              {worker?.isOnline ? '● Online (Go Offline)' : '○ Offline (Go Online)'}
            </button>
          </header>

          <div className={styles.statsGrid}>
            <div className={`card ${styles.statCard}`}>
              <span className={styles.statIcon}>⭐</span>
              <div className={styles.statInfo}>
                <span className={styles.statLabel}>Rating</span>
                <span className={styles.statValue}>{worker?.rating || 'New'}</span>
              </div>
            </div>
            <div className={`card ${styles.statCard}`}>
              <span className={styles.statIcon}>✅</span>
              <div className={styles.statInfo}>
                <span className={styles.statLabel}>Completed</span>
                <span className={styles.statValue}>{worker?.completedJobs || 0}</span>
              </div>
            </div>
            <div className={`card ${styles.statCard}`}>
              <span className={styles.statIcon}>💰</span>
              <div className={styles.statInfo}>
                <span className={styles.statLabel}>Total Earnings</span>
                <span className={styles.statValue}>{formatPrice(worker?.totalEarnings)}</span>
              </div>
            </div>
            <div className={`card ${styles.statCard}`}>
              <span className={styles.statIcon}>📥</span>
              <div className={styles.statInfo}>
                <span className={styles.statLabel}>Open Requests</span>
                <span className={styles.statValue}>{availableJobs.length}</span>
              </div>
            </div>
          </div>

          <section className={styles.section} style={{ marginBottom: '48px' }}>
            <h2 className={styles.sectionTitle}>Incoming Job Requests</h2>
            {availableJobs.length === 0 ? (
              <div className={`card ${styles.emptyState}`} style={{ padding: '40px' }}>
                <p>No pending job requests matching your skills right now.</p>
              </div>
            ) : (
              <div className={styles.bookingList}>
                {availableJobs.map(job => (
                  <div key={job._id} className={`card ${styles.bookingCard}`}>
                    <div className={styles.bookingInfo}>
                      <div className={styles.serviceIcon}>{job.serviceId?.icon || '🛠️'}</div>
                      <div>
                        <h3>{job.serviceName}</h3>
                        <p className={styles.bookingMeta}>
                          {job.userId?.name} • {job.address?.line1}, {job.address?.city}
                        </p>
                      </div>
                    </div>
                    <div className={styles.bookingStatus}>
                      <span className="badge badge-warning">pending</span>
                      <span className={styles.bookingPrice}>Earn {formatPrice(job.workerEarning || job.totalAmount)}</span>
                    </div>
                    <div className={styles.bookingActions}>
                      <button onClick={() => handleJobAction(job._id, 'accept')} className="btn btn-primary btn-sm">Accept</button>
                      {job.workerId === worker?._id && (
                        <button onClick={() => handleJobAction(job._id, 'reject')} className="btn btn-outline btn-sm">Reject</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Assigned Jobs</h2>
            {myJobs.length === 0 ? (
              <div className={`card ${styles.emptyState}`} style={{ padding: '40px' }}>
                <p>You haven&apos;t accepted any jobs yet.</p>
              </div>
            ) : (
              <div className={styles.bookingList}>
                {myJobs.map(job => (
                  <div key={job._id} className={`card ${styles.bookingCard}`} style={{ gridTemplateColumns: '1.5fr 1fr 1.5fr', gap: '12px' }}>
                    <div className={styles.bookingInfo}>
                      <div className={styles.serviceIcon}>{job.serviceId?.icon || '🛠️'}</div>
                      <div>
                        <h3>{job.serviceName}</h3>
                        <p className={styles.bookingMeta}>#{job.bookingNumber} • {job.userId?.name} ({job.userId?.phone})</p>
                      </div>
                    </div>
                    <div className={styles.bookingStatus}>
                      <span className="badge badge-primary">{job.status.replace('_', ' ')}</span>
                      <span className={styles.bookingPrice}>{formatPrice(job.workerEarning)}</span>
                    </div>
                    <div className={styles.bookingActions} style={{ flexWrap: 'wrap', gap: '8px', justifyContent: 'flex-end' }}>
                      <Link href={`/tracking/${job._id}`} className="btn btn-ghost btn-sm">Chat</Link>
                      {job.status === 'accepted' && <button onClick={() => handleJobAction(job._id, 'en-route')} className="btn btn-primary btn-sm">En Route</button>}
                      {job.status === 'en_route' && <button onClick={() => handleJobAction(job._id, 'arrived')} className="btn btn-primary btn-sm">Arrived</button>}
                      {job.status === 'arrived' && <button onClick={() => handleJobAction(job._id, 'start')} className="btn btn-primary btn-sm">Start Job</button>}
                      {job.status === 'in_progress' && (
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                          <input
                            className="input"
                            placeholder="4-digit OTP"
                            style={{ width: '110px', padding: '6px 10px' }}
                            value={otpInputs[job._id] || ''}
                            onChange={e => setOtpInputs(o => ({ ...o, [job._id]: e.target.value }))}
                          />
                          <button onClick={() => handleJobAction(job._id, 'complete', { otp: otpInputs[job._id] })} className="btn btn-primary btn-sm">Complete</button>
                        </div>
                      )}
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
