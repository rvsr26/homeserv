'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import styles from '../login/auth.module.css';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function SignupPage() {
  const [tab, setTab] = useState('user');
  const [form, setForm] = useState({ name: '', phone: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const endpoint = tab === 'user' ? '/auth/user/register' : '/auth/worker/register';
      const res = await fetch(`${API}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);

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
        <p className={styles.subtitle}>Join thousands of satisfied customers</p>

        <div className={styles.tabs}>
          <button className={`${styles.tab} ${tab === 'user' ? styles.tabActive : ''}`} onClick={() => setTab('user')}>Customer</button>
          <button className={`${styles.tab} ${tab === 'worker' ? styles.tabActive : ''}`} onClick={() => setTab('worker')}>Service Provider</button>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.field}>
            <label className="label">Full Name</label>
            <input type="text" className="input" placeholder="Your full name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className={styles.field}>
            <label className="label">Phone Number</label>
            <input type="tel" className="input" placeholder="+91 98765 43210" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} required />
          </div>
          <div className={styles.field}>
            <label className="label">Email (Optional)</label>
            <input type="email" className="input" placeholder="you@example.com" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
          </div>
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

