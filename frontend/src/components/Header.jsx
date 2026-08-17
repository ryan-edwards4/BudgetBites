// src/components/Header.jsx
import React, { useContext } from 'react';
import { useNavigate } from 'react-router';
import DarkModeToggle from './DarkModeToggle';
import { AuthContext } from '../context/AuthContext';
import '../styles/header.css';

export default function Header() {
  const { user, logout } = useContext(AuthContext) || {};
  const navigate = useNavigate();

  return (
    <header className="header">
      <div className="logo" style={{ cursor: 'pointer' }} onClick={() => navigate('/')}>
        BudgetBites
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <DarkModeToggle />
        {user ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--neutral-mid)' }}>{user.email}</span>
            <button
              className="btn btn-secondary"
              style={{ padding: '4px 10px', fontSize: '0.8rem' }}
              onClick={logout}
            >
              Logout
            </button>
            <div className="avatar logged-in" aria-label="User avatar" title={user.email} />
          </div>
        ) : (
          <button
            className="btn btn-primary"
            style={{ padding: '4px 12px', fontSize: '0.85rem' }}
            onClick={() => navigate('/login')}
          >
            Login
          </button>
        )}
      </div>
    </header>
  );
}


