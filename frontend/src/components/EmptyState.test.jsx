import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BookOpen } from 'react-feather';
import EmptyState from './EmptyState';

describe('EmptyState', () => {
  it('renders title and description', () => {
    render(<EmptyState title="No recipes yet" description="Create your first one." />);
    expect(screen.getByText('No recipes yet')).toBeInTheDocument();
    expect(screen.getByText('Create your first one.')).toBeInTheDocument();
  });

  it('does not render an action button when actionLabel/onAction are omitted', () => {
    render(<EmptyState title="Nothing here" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('renders the action button and calls onAction when clicked', async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(<EmptyState title="No recipes yet" actionLabel="+ New Recipe" onAction={onAction} icon={BookOpen} />);

    const button = screen.getByRole('button', { name: '+ New Recipe' });
    expect(button).toBeInTheDocument();

    await user.click(button);
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
