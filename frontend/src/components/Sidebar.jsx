// src/components/Sidebar.jsx
import React, { useContext } from 'react';
import { NavLink } from 'react-router';
import '../styles/sidebar.css';
import { AuthContext } from '../context/AuthContext';

const allNavItems = [
  { to: '/', label: '🏠 Dashboard', requiresAuth: false },
  { to: '/recipes', label: '📖 Recipes', requiresAuth: true },
  { to: '/meal-plans', label: '📅 Meal Plans', requiresAuth: true },
  { to: '/grocery-lists', label: '🛒 Grocery Lists', requiresAuth: true },
  { to: '/saved-recipes', label: '❤️ Saved Recipes', requiresAuth: true },
  { to: '/settings', label: '⚙️ Settings', requiresAuth: true },
];

export default function Sidebar() {
  const { user } = useContext(AuthContext) || {};
  const navItems = user ? allNavItems : allNavItems.filter((item) => !item.requiresAuth);

  return (
    <aside className="sidebar">
      <nav>
        <ul className="nav">
          {navItems.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                className={({ isActive }) => (isActive ? 'active' : '')}
              >
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}

