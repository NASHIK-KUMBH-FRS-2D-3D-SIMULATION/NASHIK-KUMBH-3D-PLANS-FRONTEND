import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from '../store/useAppStore.js';
import { isSignedIn, signIn, signOut } from './auth.js';
import { Root } from './Root.jsx';
import { navigate } from './router.js';

const go = (path) => act(() => navigate(path, { replace: true }));
const path = () => window.location.pathname;

describe('routing and sign-in', () => {
  beforeEach(() => {
    signOut();
    window.localStorage.removeItem('nk-view');
    window.history.replaceState(null, '', '/');
    useAppStore.setState({ mode: '2d', menuOpen: false, followActive: false, detailsOpen: false });
  });

  it('accepts only the configured credentials', () => {
    expect(signIn('admin@snredatas.com', 'wrong')).toBe(false);
    expect(isSignedIn()).toBe(false);
    expect(signIn(' Admin@SNREdatas.com ', 'admin@123')).toBe(true);
    expect(isSignedIn()).toBe(true);
  });

  it('shows the login screen at / and opens the station plan after signing in', () => {
    render(<Root />);
    expect(screen.getByRole('form', { name: 'Sign in' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'admin@snredatas.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'nope' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/incorrect/i);
    expect(path()).toBe('/');

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'admin@123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(path()).toBe('/nasik-road/2d');
    expect(screen.getByRole('heading', { name: 'Nasik Road Railway Station' })).toBeInTheDocument();
    expect(screen.getByLabelText('Station CCTV plan')).toBeInTheDocument();
  });

  it('sends signed-out visitors on station and old addresses back to /', () => {
    render(<Root />);
    for (const p of ['/nasik-road/2d', '/nasik-road/3d', '/nasik-road/summary', '/panel', '/2d', '/3d']) {
      go(p);
      expect(path()).toBe('/');
    }
  });

  it('opens the read-only crowd summary at /<station>/summary', () => {
    signIn('admin@snredatas.com', 'admin@123');
    render(<Root />);
    go('/nasik-road/summary');
    expect(screen.getByRole('heading', { name: 'Nasik Road' })).toBeInTheDocument();
    expect(screen.getByText('No simulation running')).toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: '3D view' })).not.toBeInTheDocument();
  });

  it('maps /<station>/2d and /3d to the view mode and the switch updates the URL', () => {
    signIn('admin@snredatas.com', 'admin@123');
    render(<Root />);
    go('/nasik-road/3d');
    expect(useAppStore.getState().mode).toBe('3d');
    go('/nasik-road/2d');
    expect(useAppStore.getState().mode).toBe('2d');

    fireEvent.click(screen.getByRole('switch', { name: '3D view' }));
    expect(path()).toBe('/nasik-road/3d');
    fireEvent.click(screen.getByRole('switch', { name: '3D view' }));
    expect(path()).toBe('/nasik-road/2d');
  });

  it('redirects old addresses to the station address and remembers the view', () => {
    signIn('admin@snredatas.com', 'admin@123');
    render(<Root />);
    go('/3d');
    expect(path()).toBe('/nasik-road/3d');
    go('/panel');
    expect(path()).toBe('/nasik-road/2d');
    go('/nasik-road');
    expect(path()).toBe('/nasik-road/2d');
    go('/nashik/3d');
    expect(path()).toBe('/nasik-road/3d');
    // Signed in, the login address goes straight back to the last view
    go('/');
    expect(path()).toBe('/nasik-road/3d');
  });

  it('profile button shows account details and signs out', () => {
    signIn('admin@snredatas.com', 'admin@123');
    render(<Root />);
    go('/nasik-road/2d');
    fireEvent.click(screen.getByRole('button', { name: 'Account' }));
    const pop = screen.getByRole('dialog', { name: 'Account details' });
    expect(pop).toHaveTextContent('admin@snredatas.com');
    expect(pop).toHaveTextContent('SNR EDatas Private Limited');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Account details' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Account' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(path()).toBe('/');
    expect(isSignedIn()).toBe(false);
  });

  it('sends unknown paths to the last station when signed in, otherwise to /', () => {
    render(<Root />);
    go('/nothing-here');
    expect(path()).toBe('/');
    act(() => {
      signIn('admin@snredatas.com', 'admin@123');
    });
    go('/another');
    expect(path()).toBe('/nasik-road/2d');
  });
});
