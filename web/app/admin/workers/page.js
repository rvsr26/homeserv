'use client';
import { useState, useEffect } from 'react';
import styles from '../admin.module.css';
import toast from 'react-hot-toast';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function WorkerManagement() {
  const [workers, setWorkers] = useState([]);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchWorkers();
  }, [statusFilter]);

  const fetchWorkers = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API}/admin/workers?status=${statusFilter}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const json = await res.json();
      if (json.success) {
        setWorkers(json.data);
      }
    } catch (err) {
      toast.error('Failed to load workers');
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (id, action) => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API}/admin/workers/${id}/${action}`, {
        method: 'PATCH',
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: action === 'reject' ? JSON.stringify({ reason: 'Documents invalid' }) : null
      });
      const json = await res.json();
      if (json.success) {
        toast.success(`Worker ${action}ed successfully`);
        fetchWorkers();
      } else {
        throw new Error(json.message);
      }
    } catch (err) {
      toast.error(err.message || `Failed to ${action} worker`);
    }
  };

  return (
    <div className={styles.workersPage}>
      <div className={styles.filterBar}>
        <div className={styles.tabs}>
          {['pending', 'approved', 'rejected'].map(s => (
            <button 
              key={s} 
              className={`${styles.tab} ${statusFilter === s ? styles.tabActive : ''}`}
              onClick={() => setStatusFilter(s)}
            >
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex-center" style={{ height: '50vh' }}><span className="spinner" /></div>
      ) : workers.length === 0 ? (
        <div className={`card ${styles.empty}`}>No workers found in this category</div>
      ) : (
        <div className={styles.workerGrid}>
          {workers.map(worker => (
            <div key={worker._id} className={`card ${styles.workerCard}`}>
              <div className={styles.workerHeader}>
                <div className={styles.workerAvatar}>{worker.name[0]}</div>
                <div className={styles.workerBasic}>
                  <h3>{worker.name}</h3>
                  <p>{worker.phone}</p>
                </div>
                <span className={`badge badge-${statusFilter === 'approved' ? 'success' : statusFilter === 'rejected' ? 'danger' : 'warning'}`}>
                  {statusFilter}
                </span>
              </div>
              
              <div className={styles.workerDetails}>
                <div className={styles.detailItem}>
                  <span>Skills</span>
                  <p>{worker.skills?.length > 0 ? worker.skills.map(s => s.name || s).join(', ') : 'General'}</p>
                </div>
                <div className={styles.detailItem}>
                  <span>Experience</span>
                  <p>{worker.experienceYears || 0} Years</p>
                </div>
              </div>

              {statusFilter === 'pending' && (
                <div className={styles.workerActions}>
                  <button onClick={() => handleAction(worker._id, 'approve')} className="btn btn-primary btn-sm">Approve</button>
                  <button onClick={() => handleAction(worker._id, 'reject')} className="btn btn-outline btn-sm">Reject</button>
                </div>
              )}

              {statusFilter === 'approved' && (
                <div className={styles.workerStats}>
                  <div className={styles.statMini}>
                    <span>Rating</span>
                    <p>⭐ {worker.rating || 'N/A'}</p>
                  </div>
                  <div className={styles.statMini}>
                    <span>Jobs</span>
                    <p>{worker.completedJobs || 0}</p>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
