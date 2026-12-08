'use client';
import { useState, useEffect } from 'react';
import styles from '../admin.module.css';
import toast from 'react-hot-toast';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchUsers = async (query = q) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API}/admin/users?q=${encodeURIComponent(query)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) setUsers(json.data || []);
    } catch {
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(''); }, []);

  const handleBan = async (id) => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API}/admin/users/${id}/ban`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message);
      toast.success('User deactivated');
      fetchUsers();
    } catch (err) {
      toast.error(err.message || 'Action failed');
    }
  };

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      <form onSubmit={(e) => { e.preventDefault(); fetchUsers(q); }} style={{ display: 'flex', gap: '10px', maxWidth: '420px' }}>
        <input className="input" placeholder="Search users by name or phone..." value={q} onChange={e => setQ(e.target.value)} />
        <button type="submit" className="btn btn-primary btn-sm">Search</button>
      </form>

      <div className={`card ${styles.tableCard}`}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Phone</th>
              <th>Role</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="5" className="text-center" style={{ padding: '32px' }}><span className="spinner" /></td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan="5" className="text-center" style={{ padding: '32px' }}>No users found</td></tr>
            ) : (
              users.map(u => (
                <tr key={u._id}>
                  <td><strong>{u.name}</strong></td>
                  <td>{u.phone}</td>
                  <td>{u.role}</td>
                  <td><span className={`badge ${u.isActive ? 'badge-success' : 'badge-danger'}`}>{u.isActive ? 'Active' : 'Banned'}</span></td>
                  <td>
                    {u.isActive && u.role !== 'admin' && (
                      <button onClick={() => handleBan(u._id)} className="btn btn-outline btn-sm">Deactivate</button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
