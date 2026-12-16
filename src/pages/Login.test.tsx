import React from 'react';
import { render } from '@testing-library/react';
import { screen, fireEvent, waitFor } from '@testing-library/dom';
import { describe, it, expect, vi } from 'vitest';
import { Login } from './Login';
import { AuthProvider } from '../contexts/AuthContext';
import { ToastProvider } from '../contexts/ToastContext';
import { BrowserRouter } from 'react-router-dom';

// Mock Supabase
vi.mock('../lib/supabase', () => {
  const mockQueryBuilder = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: { id: 1 }, error: null }),
    limit: vi.fn().mockResolvedValue({ data: [], error: null })
  };

  return {
    supabase: {
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
        onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
        signInWithPassword: vi.fn().mockResolvedValue({ data: { user: { id: 1 } }, error: null }),
      },
      from: vi.fn(() => mockQueryBuilder),
    }
  };
});

describe('Login Component', () => {
  it('renders login form', async () => {
    render(
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <Login />
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    );
    
    await waitFor(() => {
      expect(screen.getByText('IFXTrades Tradebook & research access')).toBeInTheDocument();
    });
    expect(screen.getByPlaceholderText('trader@domain.com')).toBeInTheDocument();
  });

  it('switches to sign up mode', async () => {
    render(
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <Login />
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    );

    const createTab = await screen.findByRole('button', { name: 'Create account' });
    fireEvent.click(createTab);

    expect(createTab).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByPlaceholderText('John Doe')).toBeInTheDocument();
  });
});
