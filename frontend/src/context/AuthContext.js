'use client';

import { createContext, useContext, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/utils/api';

const DEFAULT_FREE_USER = {
  id: 'usr-creator',
  name: 'TM Creator',
  email: 'creator@tmcliper.ai',
  subscription_plan: 'FREE_UNLIMITED',
  credits: 999999,
  plan: 'FREE_UNLIMITED'
};

const defaultAuthValue = {
  user: DEFAULT_FREE_USER,
  token: 'free-unlimited-access-token',
  loading: false,
  isAuthenticated: true,
  login: async () => DEFAULT_FREE_USER,
  register: async () => DEFAULT_FREE_USER,
  logout: () => {},
  refreshUser: async () => DEFAULT_FREE_USER,
};

const AuthContext = createContext(defaultAuthValue);

export function AuthProvider({ children }) {
  const router = useRouter();
  const [user, setUser] = useState(DEFAULT_FREE_USER);
  const [token, setToken] = useState('free-unlimited-access-token');
  const [loading, setLoading] = useState(false);

  // Initialize and optionally sync with default user in backend
  useEffect(() => {
    api.getMe()
      .then(res => {
        if (res && res.id) {
          setUser({
            ...res,
            subscription_plan: 'FREE_UNLIMITED',
            credits: 999999,
            plan: 'FREE_UNLIMITED'
          });
        }
      })
      .catch(() => {
        // Fallback to local default user with zero auth gating
        setUser(DEFAULT_FREE_USER);
      });
  }, []);

  const login = async () => {
    router.push('/dashboard');
    return DEFAULT_FREE_USER;
  };

  const register = async () => {
    router.push('/create');
    return DEFAULT_FREE_USER;
  };

  const logout = () => {
    setUser(DEFAULT_FREE_USER);
    router.push('/');
  };

  const refreshUser = async () => {
    return user;
  };

  return (
    <AuthContext.Provider value={{
      user,
      token,
      loading: false,
      isAuthenticated: true,
      login,
      register,
      logout,
      refreshUser
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  return context || defaultAuthValue;
}
