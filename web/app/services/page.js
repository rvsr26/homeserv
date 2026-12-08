'use client';
import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import styles from './page.module.css';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

const CATEGORIES = [
  { id: 'all', label: 'All Services', icon: '✨' },
  { id: 'home', label: 'Home', icon: '🏠' },
  { id: 'tech', label: 'Tech', icon: '💻' },
  { id: 'personal', label: 'Personal', icon: '👤' },
  { id: 'education', label: 'Education', icon: '📚' },
  { id: 'logistics', label: 'Logistics', icon: '📦' },
  { id: 'emergency', label: 'Emergency', icon: '🚨' },
];

function ServicesContent() {
  const searchParams = useSearchParams();
  const [services, setServices] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [activeCategory, setActiveCategory] = useState(searchParams.get('category') || 'all');
  const [searchQ, setSearchQ] = useState(searchParams.get('q') || '');
  const [loading, setLoading] = useState(true);

  const MOCK_SERVICES = [
    { _id: '1', slug: 'electrician', name: 'Electrician', category: 'home', icon: '⚡', description: 'Wiring, repairs & installations', basePrice: 29900, isFeatured: true },
    { _id: '2', slug: 'plumber', name: 'Plumber', category: 'home', icon: '🔧', description: 'Pipes, taps & drainage fixes', basePrice: 27900, isFeatured: true },
    { _id: '3', slug: 'ac-repair', name: 'AC Repair', category: 'home', icon: '❄️', description: 'Service, gas refill & installation', basePrice: 49900, isFeatured: true },
    { _id: '4', slug: 'carpenter', name: 'Carpenter', category: 'home', icon: '🛠️', description: 'Furniture & woodwork repairs', basePrice: 39900 },
    { _id: '5', slug: 'cleaning', name: 'Deep Cleaning', category: 'home', icon: '🧹', description: 'Full home sanitization', basePrice: 199900 },
    { _id: '6', slug: 'laptop-repair', name: 'Laptop Repair', category: 'tech', icon: '💻', description: 'Hardware & software diagnosis', basePrice: 59900 },
    { _id: '7', slug: 'wifi-installation', name: 'WiFi Setup', category: 'tech', icon: '📶', description: 'Router config & network setup', basePrice: 49900 },
    { _id: '8', slug: 'home-tutor', name: 'Home Tutor', category: 'education', icon: '📚', description: 'Expert academic coaching', basePrice: 50000 },
    { _id: '9', slug: 'parcel-pickup', name: 'Parcel Pickup', category: 'logistics', icon: '📦', description: 'Same-day local delivery', basePrice: 9900 },
  ];

  useEffect(() => {
    const fetchServices = async () => {
      try {
        const res = await fetch(`${API}/services`);
        const data = await res.json();
        if (data.success && data.data.length > 0) setServices(data.data);
        else setServices(MOCK_SERVICES);
      } catch {
        setServices(MOCK_SERVICES);
      } finally {
        setLoading(false);
      }
    };
    fetchServices();
  }, []);

  useEffect(() => {
    let result = services;
    if (activeCategory !== 'all') result = result.filter(s => s.category === activeCategory);
    if (searchQ) result = result.filter(s =>
      s.name.toLowerCase().includes(searchQ.toLowerCase()) ||
      s.description?.toLowerCase().includes(searchQ.toLowerCase())
    );
    setFiltered(result);
  }, [services, activeCategory, searchQ]);

  const formatPrice = (paise) => `₹${Math.floor(paise / 100)}`;

  return (
    <>
      <Navbar />
      <main className={styles.main}>
        {/* Page Header */}
        <div className={styles.pageHeader}>
          <div className="container">
            <h1>All <span className="text-gradient">Services</span></h1>
            <p>Find the right professional for any job, right in your neighbourhood</p>
          </div>
        </div>

        <div className="container">
          {/* Search + Filter Bar */}
          <div className={styles.filterBar}>
            <div className={styles.searchWrap}>
              <span>🔍</span>
              <input
                type="text"
                placeholder="Search services..."
                value={searchQ}
                onChange={e => setSearchQ(e.target.value)}
                className={styles.searchInput}
              />
            </div>
            <div className={styles.categoryTabs}>
              {CATEGORIES.map(cat => (
                <button
                  key={cat.id}
                  className={`${styles.catTab} ${activeCategory === cat.id ? styles.catActive : ''}`}
                  onClick={() => setActiveCategory(cat.id)}
                >
                  <span>{cat.icon}</span> {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Results */}
          {loading ? (
            <div className={styles.grid}>
              {[...Array(6)].map((_, i) => (
                <div key={i} className={`skeleton ${styles.skeletonCard}`} />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className={styles.empty}>
              <span>🔍</span>
              <h3>No services found</h3>
              <p>Try a different category or search term</p>
              <button
                className="btn btn-outline btn-sm"
                style={{ marginTop: '12px' }}
                onClick={() => { setActiveCategory('all'); setSearchQ(''); }}
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className={styles.grid}>
              {filtered.map(svc => (
                <Link key={svc._id} href={`/services/${svc.slug}`} className={styles.card}>
                  {svc.isFeatured && <span className={`badge badge-primary ${styles.featuredBadge}`}>Featured</span>}
                  <div className={styles.cardIcon}>{svc.icon}</div>
                  <div className={styles.cardBody}>
                    <h3>{svc.name}</h3>
                    <p>{svc.description}</p>
                  </div>
                  <div className={styles.cardFooter}>
                    <span className={styles.price}>From {formatPrice(svc.basePrice)}</span>
                    <span className={`badge badge-primary ${styles.catBadge}`}>{svc.category}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}

export default function ServicesPage() {
  return (
    <Suspense fallback={<div className="flex-center" style={{ height: '100vh' }}><span className="spinner" /></div>}>
      <ServicesContent />
    </Suspense>
  );
}
