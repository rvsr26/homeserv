'use client';
import { useState, useEffect } from 'react';
import styles from '../admin.module.css';
import toast from 'react-hot-toast';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function AdminServicesPage() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: '', slug: '', category: 'home', description: '', basePrice: '39900', icon: '🛠️' });
  const [saving, setSaving] = useState(false);

  const fetchServices = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/services`);
      const json = await res.json();
      if (json.success) setServices(json.data || []);
    } catch {
      toast.error('Failed to fetch services');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchServices(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API}/services`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          ...form,
          slug: form.slug || form.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          basePrice: Number(form.basePrice),
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message);
      toast.success('Service created');
      setForm({ name: '', slug: '', category: 'home', description: '', basePrice: '39900', icon: '🛠️' });
      fetchServices();
    } catch (err) {
      toast.error(err.message || 'Failed to create service');
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (id) => {
    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API}/services/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message);
      toast.success('Service deactivated');
      fetchServices();
    } catch (err) {
      toast.error(err.message || 'Failed to deactivate');
    }
  };

  return (
    <div style={{ display: 'grid', gap: '28px' }}>
      <form onSubmit={handleCreate} className="card" style={{ padding: '24px', display: 'grid', gap: '16px' }}>
        <h3>Add New Service</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
          <input className="input" placeholder="Service Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
          <input className="input" placeholder="Slug (optional)" value={form.slug} onChange={e => setForm({ ...form, slug: e.target.value })} />
          <select className="input" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
            {['home', 'tech', 'personal', 'education', 'logistics', 'emergency'].map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input className="input" type="number" min="0" placeholder="Base Price (paise)" value={form.basePrice} onChange={e => setForm({ ...form, basePrice: e.target.value })} required />
          <input className="input" placeholder="Icon emoji" value={form.icon} onChange={e => setForm({ ...form, icon: e.target.value })} />
        </div>
        <input className="input" placeholder="Service description" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} required />
        <div>
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>{saving ? 'Saving...' : 'Create Service'}</button>
        </div>
      </form>

      <div className={`card ${styles.tableCard}`}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Service</th>
              <th>Slug</th>
              <th>Category</th>
              <th>Base Price</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="5" className="text-center" style={{ padding: '32px' }}><span className="spinner" /></td></tr>
            ) : services.length === 0 ? (
              <tr><td colSpan="5" className="text-center" style={{ padding: '32px' }}>No active services</td></tr>
            ) : (
              services.map(s => (
                <tr key={s._id}>
                  <td>{s.icon || '🛠️'} <strong>{s.name}</strong></td>
                  <td><code className={styles.code}>{s.slug}</code></td>
                  <td>{s.category}</td>
                  <td>₹{Math.floor((s.basePrice || 0) / 100)}</td>
                  <td>
                    <button onClick={() => handleDeactivate(s._id)} className="btn btn-outline btn-sm">Deactivate</button>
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
