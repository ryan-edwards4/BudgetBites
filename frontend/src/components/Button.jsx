// src/components/Button.jsx
import React from 'react';
import '../styles/button.css';

/**
 * Mint-green primary button.
 */
export default function Button({
  children,
  onClick,
  icon: Icon,
  type = 'button',
  ...rest
}) {
  return (
    <button className="btn" type={type} onClick={onClick} {...rest}>
      {Icon && <Icon size={16} className="icon" aria-hidden="true" />}
      {children}
    </button>
  );
}
