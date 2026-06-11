import Link from 'next/link';
import styles from './Footer.module.css';

const LINKS = {
  Services: [
    { label: 'Electrician', href: '/services/electrician' },
    { label: 'Plumber', href: '/services/plumber' },
    { label: 'AC Repair', href: '/services/ac-repair' },
  ],
  Company: [
    { label: 'About Us', href: '/about' },
    { label: 'Blog', href: '/blog' },
    { label: 'Careers', href: '/careers' },
    { label: 'Contact', href: '/contact' },
  ],
  Legal: [
    { label: 'Privacy Policy', href: '/privacy' },
    { label: 'Terms of Service', href: '/terms' },
    { label: 'Refund Policy', href: '/refund' },
  ],
};

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.brand}>
          <div className={styles.logo}>
            <span className={styles.logoIcon}>⚡</span>
            <span className={styles.logoText}>homeserv</span>
          </div>
          <p className={styles.tagline}>
            Your trusted platform for instant home, personal, and tech services — delivered by verified professionals.
          </p>
          <div className={styles.socials}>
            {['Twitter', 'Instagram', 'LinkedIn', 'YouTube'].map(s => (
              <a key={s} href="#" className={styles.social} aria-label={s}>
                <SocialIcon name={s} />
              </a>
            ))}
          </div>
        </div>

        {Object.entries(LINKS).map(([title, links]) => (
          <div key={title} className={styles.column}>
            <h4 className={styles.colTitle}>{title}</h4>
            <ul className={styles.colLinks}>
              {links.map(l => (
                <li key={l.label}>
                  <Link href={l.href} className={styles.colLink}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div className={styles.column}>
          <h4 className={styles.colTitle}>For Providers</h4>
          <ul className={styles.colLinks}>
            <li><Link href="/provider/register" className={styles.colLink}>Register as Provider</Link></li>
            <li><Link href="/provider/login" className={styles.colLink}>Provider Login</Link></li>
            <li><Link href="/provider/docs" className={styles.colLink}>Partner Docs</Link></li>
          </ul>
        </div>
      </div>

      <div className={styles.bottom}>
        <div className="container">
          <p>© {new Date().getFullYear()} homeserv Technologies Pvt. Ltd. All rights reserved.</p>
          <p>Made with ❤️ in India</p>
        </div>
      </div>
    </footer>
  );
}

function SocialIcon({ name }) {
  const icons = { Twitter: '𝕏', Instagram: '📷', LinkedIn: '💼', YouTube: '▶' };
  return <span>{icons[name]}</span>;
}

