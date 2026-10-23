import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { FolderKanban, LogOut, Menu, X } from 'lucide-react';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/');
    setMobileOpen(false);
  };

  return (
    <nav
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 50,
        width: '100%',
        background: 'rgba(8, 8, 13, 0.88)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        borderBottom: '1px solid #181826',
      }}
    >
      <div
        style={{
          maxWidth: 1200,
          margin: '0 auto',
          padding: '0 24px',
          height: 56,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        {/* Brand — Devanagari wordmark only */}
        <Link
          to="/"
          style={{
            fontFamily: "'Noto Sans Devanagari', sans-serif",
            fontWeight: 700,
            fontSize: '1.125rem',
            letterSpacing: '-0.02em',
            color: '#f2f2f8',
            textDecoration: 'none',
            lineHeight: 1,
          }}
        >
          बनाओ
        </Link>

        {/* Right: Actions (desktop) */}
        <div className="hidden sm:flex" style={{ alignItems: 'center', gap: 12 }}>
          {isAuthenticated ? (
            <>
              <Link
                to="/projects"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 14px',
                  borderRadius: 7,
                  fontSize: '0.8125rem',
                  fontWeight: 500,
                  color: '#b8b8c4',
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid #1f1f2e',
                  textDecoration: 'none',
                  transition: 'all 0.15s ease',
                  letterSpacing: '-0.01em',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = '#f2f2f8';
                  e.currentTarget.style.borderColor = '#2a2a3e';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = '#b8b8c4';
                  e.currentTarget.style.borderColor = '#1f1f2e';
                }}
              >
                <FolderKanban size={14} />
                My Projects
              </Link>

              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.name || 'User'}
                  style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover', border: '1px solid #1f1f2e' }}
                />
              ) : (
                <div
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    background: 'rgba(34,211,238,0.15)',
                    border: '1px solid rgba(34,211,238,0.3)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    color: '#67e8f9',
                    flexShrink: 0,
                  }}
                >
                  {user?.name?.[0] || 'U'}
                </div>
              )}

              <button
                onClick={handleLogout}
                title="Sign out"
                style={{
                  padding: 6,
                  borderRadius: 6,
                  border: 'none',
                  background: 'transparent',
                  color: '#4a4a5a',
                  cursor: 'pointer',
                  display: 'flex',
                  transition: 'color 0.15s ease',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.color = '#f87171')}
                onMouseLeave={(e) => (e.currentTarget.style.color = '#4a4a5a')}
              >
                <LogOut size={15} />
              </button>
            </>
          ) : (
            <Link
              to="/login"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '8px 16px',
                borderRadius: 7,
                background: '#f5f5f7',
                color: '#08080d',
                fontSize: '0.8125rem',
                fontWeight: 600,
                textDecoration: 'none',
                letterSpacing: '-0.01em',
                transition: 'background 0.15s ease, transform 0.1s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#ffffff';
                e.currentTarget.style.transform = 'translateY(-1px)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = '#f5f5f7';
                e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              Get started
            </Link>
          )}
        </div>

        {/* Mobile hamburger */}
        <button
          className="flex sm:hidden"
          onClick={() => setMobileOpen(!mobileOpen)}
          style={{
            padding: 8,
            background: 'transparent',
            border: '1px solid #1f1f2e',
            borderRadius: 7,
            color: '#b8b8c4',
            cursor: 'pointer',
          }}
        >
          {mobileOpen ? <X size={16} /> : <Menu size={16} />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div
          style={{
            padding: '12px 24px 20px',
            borderBottom: '1px solid #181826',
            background: '#08080d',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
          className="sm:hidden"
        >
          {isAuthenticated ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Link
                to="/projects"
                onClick={() => setMobileOpen(false)}
                style={{
                  padding: '10px 0',
                  color: '#b8b8c4',
                  textDecoration: 'none',
                  fontSize: '0.875rem',
                  fontWeight: 500,
                }}
              >
                My Projects
              </Link>
              <button
                onClick={handleLogout}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#f87171',
                  fontSize: '0.875rem',
                  cursor: 'pointer',
                  padding: '8px 0',
                  textAlign: 'left',
                }}
              >
                Sign out
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              onClick={() => setMobileOpen(false)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '10px 16px',
                borderRadius: 7,
                background: '#f5f5f7',
                color: '#08080d',
                fontSize: '0.875rem',
                fontWeight: 600,
                textDecoration: 'none',
                width: '100%',
              }}
            >
              Get started
            </Link>
          )}
        </div>
      )}
    </nav>
  );
}
