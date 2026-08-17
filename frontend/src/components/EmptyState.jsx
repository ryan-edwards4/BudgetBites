// src/components/EmptyState.jsx
import React from 'react';
import '../styles/empty-state.css';
import Button from './Button';

/**
 * Re-usable empty-state UI.
 */
export default function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}) {
  return (
    <div className="empty-state">
      {Icon && <Icon className="icon" size={64} aria-hidden="true" />}
      {title && <h3>{title}</h3>}
      {description && <p>{description}</p>}
      {actionLabel && onAction && (
        <Button onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
