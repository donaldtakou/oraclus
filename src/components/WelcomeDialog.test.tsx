import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import WelcomeDialog from './WelcomeDialog';

vi.mock('@/components/Logo', () => ({ default: () => null }));

afterEach(() => {
  cleanup();
  document.body.style.overflow = '';
});

describe('Welcome dialog scroll lifecycle', () => {
  it('does not restore a stale overflow lock after another overlay releases it', async () => {
    document.body.style.overflow = 'hidden';
    const { rerender } = render(<WelcomeDialog open onOpenChange={() => {}} />);
    document.body.style.overflow = '';
    rerender(<WelcomeDialog open={false} onOpenChange={() => {}} />);
    await waitFor(() => expect(document.body.style.overflow).toBe(''));
    await waitFor(() => expect(document.body.hasAttribute('data-scroll-locked')).toBe(false));
  });

  it('releases its scroll lock when leaving the dashboard while open', async () => {
    const { unmount } = render(<WelcomeDialog open onOpenChange={() => {}} />);
    expect(document.body.hasAttribute('data-scroll-locked')).toBe(true);
    unmount();
    await waitFor(() => expect(document.body.hasAttribute('data-scroll-locked')).toBe(false));
    expect(document.body.style.overflow).toBe('');
  });
});