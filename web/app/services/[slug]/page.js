'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Navbar from '../../../components/Navbar';
import Footer from '../../../components/Footer';
import styles from './page.module.css';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

const SERVICES_DATA = {
  electrician: {
    name: 'Electrician', icon: '⚡', category: 'Home',
    description: 'Expert electricians for all electrical repairs, wiring, installations and safety checks.',
    rating: 4.8, reviews: 2340, completions: 15000, basePrice: 29900,
    pricingTiers: [
      { label: 'Basic Repair', description: 'Switches, sockets, fan repairs', basePrice: 29900, duration: 45 },
      { label: 'Advanced Repair', description: 'MCB, wiring, heavy appliances', basePrice: 59900, duration: 90 },
      { label: 'New Installation', description: 'Full room wiring & panels', basePrice: 99900, duration: 180 },
    ],
    includes: ['Free inspection', 'Quality parts used', 'Post-work cleanup', '30-day warranty'],
    faqs: [
      { q: 'How long does a basic repair take?', a: 'Most basic repairs take 30-60 minutes.' },
      { q: 'Are your electricians certified?', a: 'Yes, all our electricians hold valid ITI/government certifications.' },
    ],
  },
  plumber: {
    name: 'Plumber', icon: '🔧', category: 'Home',
    description: 'Professional plumbers for leaks, pipe repairs, faucet installation, and drainage cleaning.',
    rating: 4.7, reviews: 1870, completions: 12000, basePrice: 27900,
    pricingTiers: [
      { label: 'Basic Plumbing', description: 'Tap, faucet, minor leaks', basePrice: 27900, duration: 30 },
      { label: 'Pipe Repair', description: 'Pipe joints, blockages', basePrice: 49900, duration: 60 },
      { label: 'Installation', description: 'Geyser, basin, toilet installation', basePrice: 79900, duration: 120 },
    ],
    includes: ['Free diagnosis', 'Genuine spare parts', 'No hidden charges', '7-day guarantee'],
    faqs: [
      { q: 'Do you provide emergency plumbing?', a: 'Yes, we offer 24/7 emergency plumbing services.' },
    ],
  },
  'ac-repair': {
    name: 'AC Repair & Service', icon: '❄️', category: 'Home',
    description: 'Complete AC repair, deep cleaning, gas refilling, and brand-new installation by certified technicians.',
    rating: 4.9, reviews: 3100, completions: 22000, basePrice: 49900,
    pricingTiers: [
      { label: 'AC Service', description: 'Cleaning & general servicing', basePrice: 49900, duration: 60 },
      { label: 'AC Repair', description: 'Fault diagnosis & repair', basePrice: 79900, duration: 90 },
      { label: 'Gas Refilling', description: 'R22 / R410A gas refill', basePrice: 149900, duration: 60 },
      { label: 'AC Installation', description: 'New AC unit installation', basePrice: 199900, duration: 180 },
    ],
    includes: ['Free inspection', 'Genuine gas & parts', 'Post-service cleaning', '90-day service warranty'],
    faqs: [
      { q: 'Which AC brands do you service?', a: 'We service all major brands: Daikin, Voltas, LG, Samsung, Hitachi, Blue Star, etc.' },
      { q: 'How often should I service my AC?', a: 'Ideally once a year before summer season begins.' },
    ],
  },
};

export default function ServiceDetailPage({ params }) {
  const slug = params.slug;
  const fallback = SERVICES_DATA[slug];
  const [apiService, setApiService] = useState(null);
  const [fetched, setFetched] = useState(false);
  const [selectedTier, setSelectedTier] = useState(0);
  const [activeFaq, setActiveFaq] = useState(null);
  const router = useRouter();

  useEffect(() => {
    fetch(`${API}/services/${slug}`)
      .then(r => r.json())
      .then(d => { if (d.success && d.data) setApiService(d.data); })
      .catch(() => {})
      .finally(() => setFetched(true));
  }, [slug]);

  const service = apiService ? {
    ...fallback,
    ...apiService,
    rating: apiService.avgRating || fallback?.rating || 4.8,
    reviews: fallback?.reviews || Math.max(12, (apiService.totalBookings || 0) * 3),
    completions: apiService.totalBookings || fallback?.completions || 100,
    pricingTiers: apiService.pricingTiers?.length > 0
      ? apiService.pricingTiers.map((t, i) => ({ ...t, duration: t.duration || fallback?.pricingTiers?.[i]?.duration || apiService.estimatedDuration || 60 }))
      : (fallback?.pricingTiers || [{ label: 'Standard Visit', description: apiService.description, basePrice: apiService.basePrice, duration: apiService.estimatedDuration || 60 }]),
    includes: fallback?.includes || ['Verified professional', 'Standard tools included', 'Post-work cleanup', '30-day service warranty'],
    faqs: fallback?.faqs || [{ q: 'Are professionals background verified?', a: 'Yes, all providers undergo verification before approval.' }],
  } : fallback;

  if (!fetched && !service) {
    return (
      <>
        <Navbar />
        <div className="flex-center" style={{ height: '60vh' }}><span className="spinner" /></div>
        <Footer />
      </>
    );
  }

  if (!service) {
    return (
      <>
        <Navbar />
        <div className={styles.notFound}>
          <h2>Service not found</h2>
          <Link href="/services" className="btn btn-primary">View All Services</Link>
        </div>
        <Footer />
      </>
    );
  }

  const formatPrice = (p) => `₹${Math.floor(p / 100)}`;
  const tier = service.pricingTiers[selectedTier];

  return (
    <>
      <Navbar />
      <main className={styles.main}>
        <div className="container">
          <div className={styles.layout}>
            {/* ── LEFT ── */}
            <div className={styles.left}>
              {/* Hero */}
              <div className={styles.hero}>
                <div className={styles.heroIcon}>{service.icon}</div>
                <div>
                  <div className={styles.breadcrumb}>
                    <Link href="/services">Services</Link> / {service.category} / {service.name}
                  </div>
                  <h1>{service.name}</h1>
                  <div className={styles.meta}>
                    <div className={styles.rating}>
                      <span>⭐</span>
                      <span>{service.rating}</span>
                      <span className={styles.ratingCount}>({service.reviews.toLocaleString()} reviews)</span>
                    </div>
                    <span className={styles.metaDot}>•</span>
                    <span className={styles.completions}>{service.completions.toLocaleString()}+ completed</span>
                  </div>
                </div>
              </div>

              <p className={styles.desc}>{service.description}</p>

              {/* Includes */}
              <div className={styles.section}>
                <h3>What&apos;s Included</h3>
                <div className={styles.includesList}>
                  {service.includes.map(item => (
                    <div key={item} className={styles.includeItem}>
                      <span className={styles.checkIcon}>✅</span>
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* FAQs */}
              <div className={styles.section}>
                <h3>Frequently Asked Questions</h3>
                {service.faqs.map((faq, i) => (
                  <div key={i} className={styles.faqItem}>
                    <button
                      className={styles.faqQ}
                      onClick={() => setActiveFaq(activeFaq === i ? null : i)}
                    >
                      {faq.q}
                      <span className={styles.faqChevron}>{activeFaq === i ? '▲' : '▼'}</span>
                    </button>
                    {activeFaq === i && <p className={styles.faqA}>{faq.a}</p>}
                  </div>
                ))}
              </div>
            </div>

            {/* ── RIGHT (Booking Card) ── */}
            <div className={styles.right}>
              <div className={styles.bookingCard}>
                <h3>Choose a Plan</h3>
                <div className={styles.tiers}>
                  {service.pricingTiers.map((t, i) => (
                    <button
                      key={i}
                      className={`${styles.tier} ${selectedTier === i ? styles.tierActive : ''}`}
                      onClick={() => setSelectedTier(i)}
                    >
                      <div className={styles.tierLabel}>{t.label}</div>
                      <div className={styles.tierDesc}>{t.description}</div>
                      <div className={styles.tierFooter}>
                        <span className={styles.tierPrice}>{formatPrice(t.basePrice)}</span>
                        <span className={styles.tierDuration}>{t.duration} min</span>
                      </div>
                    </button>
                  ))}
                </div>

                <div className={styles.priceBreakdown}>
                  <div className={styles.priceRow}>
                    <span>Base Price</span>
                    <span>{formatPrice(tier.basePrice)}</span>
                  </div>
                  <div className={styles.priceRow}>
                    <span>GST (18%)</span>
                    <span>{formatPrice(Math.round(tier.basePrice * 0.18))}</span>
                  </div>
                  <div className={`${styles.priceRow} ${styles.priceTotal}`}>
                    <span>Total</span>
                    <span>{formatPrice(Math.round(tier.basePrice * 1.18))}</span>
                  </div>
                </div>

                <button
                  className={`btn btn-primary ${styles.bookBtn}`}
                  onClick={() => router.push(`/book?service=${slug}&tier=${selectedTier}`)}
                >
                  Book Now — {formatPrice(Math.round(tier.basePrice * 1.18))}
                </button>

                <div className={styles.bookingMeta}>
                  <span>💳 Pay after service</span>
                  <span>🔒 Secure payment</span>
                  <span>📞 Free cancellation</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
