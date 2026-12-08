'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import styles from '../login/auth.module.css';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function SignupPage() {
  const [tab, setTab] = useState('user');
  const [services, setServices] = useState([]);
  const [form, setForm] = useState({ name: '', phone: '', email: '', password: '', skillId: '', experienceYears: '1' });
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    fetch(`${API}/services`)
      .then(r => r.json())
      .then(d => {
        if (d.success && d.data?.length) {
          setServices(d.data);
          setForm(f => ({ ...f, skillId: d.data[0]._id }));
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const endpoint = tab === 'user' ? '/auth/user/register' : '/auth/worker/register';
      const payload = tab === 'user'
        ? { name: form.name, phone: form.phone, email: form.email, password: form.password }
        : {
            name: form.name,
            phone: form.phone,
            email: form.email,
            password: form.password,
            skills: form.skillId ? [form.skillId] : [],
            experienceYears: Number(form.experienceYears) || 0,
          };

      const res = await fetch(`${API}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message || data.errors?.[0]?.msg);

      if (tab === 'user') {
        localStorage.setItem('accessToken', data.accessToken);
        localStorage.setItem('user', JSON.stringify(data.user));
        toast.success('Account created! Welcome 🎉');
        router.push('/dashboard');
      } else {
        toast.success('Registration submitted! Await admin approval.');
        router.push('/auth/login');
      }
    } catch (err) {
      toast.error(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.logo}><span>⚡</span> <span className={styles.logoText}>homeserv</span></div>
        <h1 className={styles.title}>Create Account</h1>
        <p className={styles.subtitle}>Join HomeServ as a customer or service provider</p>

        <div className={styles.tabs}>
          <button type="button" className={`${styles.tab} ${tab === 'user' ? styles.tabActive : ''}`} onClick={() => setTab('user')}>Customer</button>
          <button type="button" className={`${styles.tab} ${tab === 'worker' ? styles.tabActive : ''}`} onClick={() => setTab('worker')}>Service Provider</button>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.field}>
            <label className="label">Full Name</label>
            <input type="text" className="input" placeholder="Your full name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className={styles.field}>
            <label className="label">Phone Number</label>
            <input type="tel" className="input" placeholder="9876543210" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} required />
          </div>
          <div className={styles.field}>
            <label className="label">Email (Optional)</label>
            <input type="email" className="input" placeholder="you@example.com" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
          </div>
          {tab === 'worker' && (
            <>
              <div className={styles.field}>
                <label className="label">Primary Service Skill</label>
                <select className="input" value={form.skillId} onChange={e => setForm({ ...form, skillId: e.target.value })}>
                  {services.map(s => (
                    <option key={s._id} value={s._id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className={styles.field}>
                <label className="label">Experience (Years)</label>
                <input type="number" min="0" max="50" className="input" value={form.experienceYears} onChange={e => setForm({ ...form, experienceYears: e.target.value })} />
              </div>
            </>
          )}
          <div className={styles.field}>
            <label className="label">Password</label>
            <input type="password" className="input" placeholder="Min 6 characters" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required minLength={6} />
          </div>
          <button type="submit" className={`btn btn-primary ${styles.submitBtn}`} disabled={loading}>
            {loading ? <span className="spinner" /> : (tab === 'user' ? 'Create Account' : 'Apply as Provider')}
          </button>
        </form>

        <p className={styles.switch}>
          Already have an account?{' '}
          <Link href="/auth/login" className={styles.switchLink}>Sign in</Link>
        </p>
      </div>
      <div className={styles.bgOrb1} />
      <div className={styles.bgOrb2} />
    </div>
  );
}
