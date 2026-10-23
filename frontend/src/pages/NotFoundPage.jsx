import React from 'react';
import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#08080d',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        padding: '24px',
        fontFamily: "'Inter', system-ui, sans-serif",
      }}
    >
      <p
        style={{
          fontSize: '7rem',
          fontWeight: 800,
          color: '#f2f2f8',
          letterSpacing: '-0.06em',
          lineHeight: 1,
          margin: '0 0 16px',
        }}
      >
        404
      </p>
      <p
        style={{
          fontSize: '1.125rem',
          color: '#6b6b80',
          marginBottom: 32,
          letterSpacing: '-0.01em',
        }}
      >
        Page not found
      </p>
      <Link
        to="/"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '10px 20px',
          borderRadius: 8,
          background: '#f5f5f7',
          color: '#08080d',
          fontSize: '0.875rem',
          fontWeight: 600,
          textDecoration: 'none',
          letterSpacing: '-0.01em',
          transition: 'background 0.15s ease',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = '#ffffff')}
        onMouseLeave={(e) => (e.currentTarget.style.background = '#f5f5f7')}
      >
        Go home
      </Link>
    </div>
  );
}
