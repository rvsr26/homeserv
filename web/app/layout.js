import './globals.css';
import { Toaster } from 'react-hot-toast';

export const metadata = {
  title: {
    default: 'homeserv — Book Any Local Service Instantly',
    template: '%s | homeserv',
  },
  description: 'Book electrical, plumbing, AC repair and more home services instantly. Verified professionals at your doorstep.',
  keywords: ['electrician', 'plumber', 'AC repair', 'home services', 'homeserv'],
  openGraph: {
    type: 'website',
    siteName: 'homeserv',
    title: 'homeserv — Book Any Local Service Instantly',
    description: 'Book home services instantly with verified professionals near you.',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=Outfit:wght@300;400;500;600;700;800;900&display=swap" rel="stylesheet" />
      </head>
      <body>
        {children}
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#16161E',
              color: '#F0F0FF',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '12px',
              fontFamily: 'Inter, sans-serif',
            },
          }}
        />
      </body>
    </html>
  );
}



// Update: optimization and refinement

// Update: optimization and refinement