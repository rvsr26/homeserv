'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from './Navbar.module.css';

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState(null);
  const pathname = usePathname();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    
    // Check for user in localStorage
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (e) {
        console.error('Failed to parse user', e);
      }
    }

    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('accessToken');
    setUser(null);
    window.location.href = '/';
  };

  return (
    <nav className={`${styles.nav} ${scrolled ? styles.scrolled : ''}`}>
      <div className={`container ${styles.inner}`}>
        {/* Logo */}
        <Link href="/" className={styles.logo}>
          <span className={styles.logoIcon}>⚡</span>
          <span className={styles.logoText}>homeserv</span>
        </Link>

        {/* Desktop links */}
        <div className={styles.links}>
          <Link href="/services" className={`${styles.link} ${pathname === '/services' ? styles.active : ''}`}>Services</Link>
          {user && (
            <>
              <Link href={user.role === 'worker' ? '/worker/dashboard' : '/dashboard'} className={`${styles.link} ${pathname.includes('dashboard') ? styles.active : ''}`}>Dashboard</Link>
              {user.role === 'admin' && (
                <Link href="/admin" className={`${styles.link} ${pathname.startsWith('/admin') ? styles.active : ''}`}>Admin</Link>
              )}
            </>
          )}
          <Link href="/subscription" className={`${styles.link} ${pathname === '/subscription' ? styles.active : ''}`}>Premium</Link>
        </div>

        {/* CTA or User Menu */}
        <div className={styles.cta}>
          {!user ? (
            <>
              <Link href="/auth/login" className="btn btn-ghost btn-sm">Login</Link>
              <Link href="/auth/signup" className="btn btn-primary btn-sm">Get Started</Link>
            </>
          ) : (
            <div className={styles.userMenu}>
              <div className={styles.userInfo}>
                <span className={styles.userName}>{user.name}</span>
                <span className={styles.userRole}>{user.role}</span>
              </div>
              <button onClick={handleLogout} className="btn btn-ghost btn-sm">Logout</button>
            </div>
          )}
        </div>

        {/* Hamburger */}
        <button
          className={styles.hamburger}
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle menu"
        >
          <span className={`${styles.bar} ${menuOpen ? styles.open : ''}`} />
          <span className={`${styles.bar} ${menuOpen ? styles.open : ''}`} />
          <span className={`${styles.bar} ${menuOpen ? styles.open : ''}`} />
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className={styles.mobileMenu}>
          <Link href="/services" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Services</Link>
          {user && (
            <>
              <Link href={user.role === 'worker' ? '/worker/dashboard' : '/dashboard'} className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Dashboard</Link>
              {user.role === 'admin' && (
                <Link href="/admin" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Admin Panel</Link>
              )}
            </>
          )}
          <Link href="/subscription" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Premium</Link>
          {!user ? (
            <>
              <Link href="/auth/login" className={styles.mobileLink} onClick={() => setMenuOpen(false)}>Login</Link>
              <Link href="/auth/signup" className={`btn btn-primary ${styles.mobileBtn}`} onClick={() => setMenuOpen(false)}>Get Started</Link>
            </>
          ) : (
            <button onClick={handleLogout} className={`btn btn-outline ${styles.mobileBtn}`}>Logout</button>
          )}
        </div>
      )}
    </nav>
  );
}

