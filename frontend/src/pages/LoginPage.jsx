import React, { useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import GoogleButton from '../components/GoogleButton';
import { ArrowLeft } from 'lucide-react';

export default function LoginPage() {
  const { isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Redirect if already authenticated
  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      const destination = location.state?.from?.pathname || '/projects';
      navigate(destination, { replace: true });
    }
  }, [isAuthenticated, isLoading, navigate, location]);

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#08080d',
        color: '#f2f2f8',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: "'Inter', system-ui, sans-serif",
      }}
    >
      {/* Top bar */}
      <header
        style={{
          padding: '20px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          maxWidth: 1200,
          margin: '0 auto',
          width: '100%',
        }}
      >
        <Link
          to="/"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: '0.8125rem',
            color: '#6b6b80',
            textDecoration: 'none',
            transition: 'color 0.15s ease',
            fontWeight: 500,
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = '#f2f2f8')}
          onMouseLeave={(e) => (e.currentTarget.style.color = '#6b6b80')}
        >
          <ArrowLeft size={14} />
          Back
        </Link>

        <Link
          to="/"
          style={{
            fontFamily: "'Noto Sans Devanagari', sans-serif",
            fontWeight: 700,
            fontSize: '1rem',
            letterSpacing: '-0.02em',
            color: '#f2f2f8',
            textDecoration: 'none',
          }}
        >
          बनाओ
        </Link>
      </header>

      {/* Main content */}
      <main
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
        }}
      >
        <div style={{ width: '100%', maxWidth: 360 }}>
          {/* Logo & heading */}
          <div style={{ textAlign: 'center', marginBottom: 36 }}>
            <div
              style={{
                fontFamily: "'Noto Sans Devanagari', sans-serif",
                fontWeight: 700,
                fontSize: '2rem',
                letterSpacing: '-0.02em',
                color: '#f2f2f8',
                marginBottom: 16,
                lineHeight: 1,
              }}
            >
              बनाओ
            </div>

            <h1
              style={{
                fontSize: '1.375rem',
                fontWeight: 700,
                letterSpacing: '-0.04em',
                color: '#f2f2f8',
                marginTop: 0,
                marginBottom: 8,
              }}
            >
              Welcome back
            </h1>
            <p style={{ fontSize: '0.875rem', color: '#6b6b80', lineHeight: 1.6 }}>
              Sign in to create and manage your projects.
            </p>
          </div>

          {/* Sign-in card */}
          <div
            style={{
              background: '#0d0d14',
              border: '1px solid #1f1f2e',
              borderRadius: 12,
              padding: '28px 24px',
            }}
          >
            <GoogleButton text="Continue with Google" />

            <div
              style={{
                marginTop: 24,
                paddingTop: 20,
                borderTop: '1px solid #181826',
                textAlign: 'center',
              }}
            >
              <p
                style={{
                  fontSize: '0.75rem',
                  color: '#4a4a5a',
                  lineHeight: 1.6,
                  margin: 0,
                }}
              >
                By continuing you agree to our{' '}
                <span style={{ color: '#6b6b80' }}>Terms of Service</span> and{' '}
                <span style={{ color: '#6b6b80' }}>Privacy Policy</span>.
              </p>
            </div>
          </div>

          {/* Reassurance line */}
          <p
            style={{
              fontSize: '0.78rem',
              color: '#4a4a5a',
              textAlign: 'center',
              marginTop: 20,
              letterSpacing: '0.01em',
            }}
          >
            No password · Secured by Google OAuth 2.0
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer
        style={{
          padding: '20px 24px',
          textAlign: 'center',
        }}
      >
        <p style={{ fontSize: '0.75rem', color: '#4a4a5a', margin: 0 }}>
          © {new Date().getFullYear()} Banāo. All rights reserved.
        </p>
      </footer>
    </div>
  );
}
