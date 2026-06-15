'use client';
import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import styles from './admin.module.css';

export default function AdminLayout({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    const token = localStorage.getItem('accessToken');
    
    if (!savedUser || !token) {
      router.push('/auth/login');
      return;
    }

    const userData = JSON.parse(savedUser);
    if (userData.role !== 'admin') {
      router.push('/dashboard');
      return;
    }

    setUser(userData);
    setLoading(false);
  }, []);

  if (loading) return <div className="flex-center" style={{ height: '100vh' }}><span className="spinner" /></div>;

  const navItems = [
    { label: 'Overview', path: '/admin', icon: '📊' },
    { label: 'Bookings', path: '/admin/bookings', icon: '📅' },
    { label: 'Workers', path: '/admin/workers', icon: '👷' },
    { label: 'Services', path: '/admin/services', icon: '🛠️' },
    { label: 'Users', path: '/admin/users', icon: '👥' },
    { label: 'Analytics', path: '/admin/analytics', icon: '📈' },
    { label: 'Back to Home', path: '/', icon: '🏠' },
  ];

  return (
    <div className={styles.layout}>
      {/* Sidebar */}
      <aside className={styles.sidebar}>
        <div className={styles.sidebarHeader}>
          <span className={styles.logoIcon}>⚡</span>
          <span className={styles.logoText}>AdminPanel</span>
        </div>
        
        <nav className={styles.sideNav}>
          {navItems.map(item => (
            <Link 
              key={item.path} 
              href={item.path} 
              className={`${styles.navItem} ${pathname === item.path ? styles.active : ''}`}
            >
              <span className={styles.navIcon}>{item.icon}</span>
              <span className={styles.navLabel}>{item.label}</span>
            </Link>
          ))}
        </nav>

        <div className={styles.sidebarFooter}>
          <div className={styles.adminInfo}>
            <div className={styles.avatar}>{user.name[0]}</div>
            <div>
              <p className={styles.adminName}>{user.name}</p>
              <p className={styles.adminRole}>Super Admin</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className={styles.main}>
        <header className={styles.topBar}>
          <h1 className={styles.pageTitle}>
            {navItems.find(i => i.path === pathname)?.label || 'Dashboard'}
          </h1>
          <div className={styles.topActions}>
            <button className={styles.iconBtn}>🔔</button>
            <button className={styles.iconBtn}>⚙️</button>
          </div>
        </header>
        <div className={styles.content}>
          {children}
        </div>
      </main>
    </div>
  );
}


// Update: optimization and refinement