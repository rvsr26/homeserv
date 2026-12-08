'use client';
import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import Navbar from '../../../components/Navbar';
import Footer from '../../../components/Footer';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function ReviewPage() {
  const { bookingId } = useParams();
  const router = useRouter();
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('accessToken');
    if (!token) { router.push('/auth/login'); return; }
    setSubmitting(true);
    try {
      const res = await fetch(`${API}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ bookingId, rating, title, comment }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message);
      toast.success('Thank you for your review!');
      router.push('/dashboard');
    } catch (err) {
      toast.error(err.message || 'Could not submit review');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Navbar />
      <main style={{ minHeight: '85vh', paddingTop: '120px', paddingBottom: '60px' }}>
        <div className="container" style={{ maxWidth: '540px' }}>
          <form onSubmit={handleSubmit} className="card" style={{ padding: '32px', display: 'grid', gap: '20px' }}>
            <h1 className="text-gradient">Rate Your Experience</h1>
            <div>
              <label className="label">Rating</label>
              <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
                {[1, 2, 3, 4, 5].map(n => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    className={`btn btn-sm ${rating >= n ? 'btn-primary' : 'btn-outline'}`}
                  >
                    ⭐ {n}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="label">Headline (Optional)</label>
              <input className="input" placeholder="Quick and reliable work" value={title} onChange={e => setTitle(e.target.value)} />
            </div>
            <div>
              <label className="label">Your Feedback</label>
              <textarea className="input" rows={4} placeholder="Share details about the service..." value={comment} onChange={e => setComment(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit Review'}
            </button>
          </form>
        </div>
      </main>
      <Footer />
    </>
  );
}
