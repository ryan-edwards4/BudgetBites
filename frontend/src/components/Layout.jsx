// src/components/Layout.jsx
import React, { useEffect, useState, useContext } from 'react';
import { Outlet } from 'react-router';
import Header from './Header';
import Sidebar from './Sidebar';
import OnboardingModal from './OnboardingModal';
import { getProfile } from '../api';
import { AuthContext } from '../context/AuthContext';
import '../styles/layout.css';

export default function Layout() {
  const { user } = useContext(AuthContext);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      getProfile()
        .then(data => setProfile(data))
        .catch(err => console.error("Failed to load profile", err))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [user]);

  const needsOnboarding = profile && profile.health_goal === null;

  return (
    <div className="app-wrapper" style={{ display: 'flex' }}>
      <Sidebar />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <Header />
        <main className="route-container fade-enter fade-enter-active">
          {!loading && needsOnboarding && (
            <OnboardingModal
              profile={profile}
              onComplete={(updatedData) => setProfile({ ...profile, ...updatedData })}
            />
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
