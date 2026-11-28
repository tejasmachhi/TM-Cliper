'use client';

import { useSession } from '@/context/SessionContext';

export function AuthProvider({ children }) {
  return children;
}

export function useAuth() {
  const { session, loading } = useSession();
  return {
    user: session ? { id: session.session_id, name: 'Workspace Session' } : null,
    loading,
    isAuthenticated: true,
  };
}
