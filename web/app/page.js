'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Search, ChevronRight, Zap, Shield, Clock, Star } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import styles from './page.module.css';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

const CATEGORIES = [
  { id: 'home', label: 'Home', icon: '🏠' },
  { id: 'tech', label: 'Tech', icon: '💻' },
  { id: 'personal', label: 'Personal', icon: '👤' },
  { id: 'education', label: 'Education', icon: '📚' },
  { id: 'logistics', label: 'Logistics', icon: '📦' },
  { id: 'emergency', label: 'Emergency', icon: '🚨' },
];

export default function LandingPage() {
  const router = useRouter();
  const [services, setServices] = useState([]);
  const [searchQ, setSearchQ] = useState('');
  const [loading, setLoading] = useState(true);

  const handleSearch = (e) => {
    e.preventDefault();
    const q = searchQ.trim();
    router.push(q ? `/services?q=${encodeURIComponent(q)}` : '/services');
  };

  const MOCK_SERVICES = [
    { _id: '1', slug: 'electrician', name: 'Electrician', category: 'home', icon: '⚡', description: 'Wiring, repairs & installations', basePrice: 29900, isFeatured: true },
    { _id: '2', slug: 'plumber', name: 'Plumber', category: 'home', icon: '🔧', description: 'Pipes, taps & drainage fixes', basePrice: 27900, isFeatured: true },
    { _id: '3', slug: 'ac-repair', name: 'AC Repair', category: 'home', icon: '❄️', description: 'Service, gas refill & installation', basePrice: 49900, isFeatured: true },
  ];

  useEffect(() => {
    const fetchServices = async () => {
      try {
        const res = await fetch(`${API}/services`);
        const data = await res.json();
        if (data.success && data.data.length > 0) setServices(data.data.filter(s => s.isFeatured));
        else setServices(MOCK_SERVICES);
      } catch {
        setServices(MOCK_SERVICES);
      } finally {
        setLoading(false);
      }
    };
    fetchServices();
  }, []);

  const formatPrice = (paise) => `₹${Math.floor(paise / 100)}`;

  return (
    <div className={styles.main}>
      <Navbar />

      {/* Hero Section */}
      <section className={styles.hero}>
        <div className="container">
          <motion.div 
            className={styles.heroContent}
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <div className={styles.heroBadge}>
              <Zap size={14} />
              <span>India&apos;s Most Trusted Service SuperApp</span>
            </div>
            <h1 className={styles.heroTitle}>
              Professional Services <br />
              <span className="text-gradient">At Your Doorstep.</span>
            </h1>
            <p className={styles.heroSubtitle}>
              Connecting you with verified professionals for home repairs, 
              tech support, personal care, and more. Fast, secure, and reliable.
            </p>

            <form onSubmit={handleSearch} className={styles.searchBox}>
              <input 
                type="text" 
                placeholder="What service do you need today?" 
                value={searchQ}
                onChange={e => setSearchQ(e.target.value)}
                className={styles.searchInput}
                aria-label="Search services"
              />
              <button type="submit" className={styles.searchBtn}>
                <span className="hide-mobile">Search Services</span>
                <Search size={20} className="show-mobile" />
              </button>
            </form>
          </motion.div>
        </div>
        <div className={styles.bgOrb1} />
        <div className={styles.bgOrb2} />
      </section>

      {/* Categories */}
      <section className={styles.categories}>
        <div className="container">
          <div className={styles.catGrid}>
            {CATEGORIES.map((cat, i) => (
              <Link
                key={cat.id}
                href={`/services?category=${cat.id}`}
                style={{ textDecoration: 'none', color: 'inherit' }}
              >
                <motion.div 
                  className={styles.catCard}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.08 }}
                >
                  <span className={styles.catIcon}>{cat.icon}</span>
                  <span className={styles.catLabel}>{cat.label}</span>
                </motion.div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Services */}
      <section className={styles.featured}>
        <div className="container">
          <div className={styles.sectionHeader}>
            <div>
              <h2 className="text-gradient">Featured Services</h2>
              <p>Top-rated professionals for your most common needs</p>
            </div>
            <Link href="/services" className="btn btn-ghost">
              View All Services <ChevronRight size={16} />
            </Link>
          </div>

          <div className={styles.grid}>
            {loading ? (
              [...Array(3)].map((_, i) => (
                <div key={i} className={`skeleton ${styles.card}`} style={{ height: '300px' }} />
              ))
            ) : (
              services.map((svc, i) => (
                <motion.div
                  key={svc._id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.1 }}
                  viewport={{ once: true }}
                >
                  <Link href={`/services/${svc.slug}`} className={styles.card}>
                    <span className={`badge badge-primary ${styles.featuredBadge}`}>Featured</span>
                    <div className={styles.cardIcon}>{svc.icon}</div>
                    <div className={styles.cardBody}>
                      <h3>{svc.name}</h3>
                      <p>{svc.description}</p>
                    </div>
                    <div className={styles.cardFooter}>
                      <span className={styles.price}>From {formatPrice(svc.basePrice)}</span>
                      <span className={`badge badge-success`}>Verified</span>
                    </div>
                  </Link>
                </motion.div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="section" style={{ background: 'rgba(255,255,255,0.02)' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: '60px' }}>
            <h2 className="text-gradient">Why Choose HomeServ?</h2>
            <p style={{ color: 'var(--text-secondary)' }}>The gold standard in hyperlocal services</p>
          </div>

          <div className="grid-3">
            {[
              { icon: <Shield size={32} />, title: 'Verified Pros', desc: 'Every provider undergoes strict background checks and skill verification.' },
              { icon: <Clock size={32} />, title: 'Instant Booking', desc: 'Need help now? Book immediate service and get a pro within 30 minutes.' },
              { icon: <Star size={32} />, title: 'Premium Quality', desc: 'We maintain a 4.5+ average rating. Satisfaction guaranteed or money back.' },
            ].map((item, i) => (
              <div key={i} className="card" style={{ padding: '40px', textAlign: 'center' }}>
                <div style={{ color: 'var(--primary)', marginBottom: '20px', display: 'flex', justifyContent: 'center' }}>{item.icon}</div>
                <h3>{item.title}</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
