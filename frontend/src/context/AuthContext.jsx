import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    // Une valeur corrompue dans le navigateur ne doit jamais bloquer l'application
    try {
      const saved = localStorage.getItem('irrigation_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      localStorage.removeItem('irrigation_user');
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('irrigation_token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) {
      api.getMe()
        .then((res) => {
          if (!res.user) throw new Error('Profil introuvable');
          setUser(res.user);
          localStorage.setItem('irrigation_user', JSON.stringify(res.user));
        })
        .catch(() => {
          logout();
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }

    const handleUnauthorized = () => logout();
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, [token]);

  const login = async (email, password) => {
    const res = await api.login(email, password);
    setToken(res.token);
    setUser(res.user);
    localStorage.setItem('irrigation_token', res.token);
    localStorage.setItem('irrigation_user', JSON.stringify(res.user));
    return res.user;
  };

  const register = async (nom, email, password) => {
    const res = await api.register(nom, email, password);
    setToken(res.token);
    setUser(res.user);
    localStorage.setItem('irrigation_token', res.token);
    localStorage.setItem('irrigation_user', JSON.stringify(res.user));
    return res.user;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('irrigation_token');
    localStorage.removeItem('irrigation_user');
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout, isAuthenticated: Boolean(token) }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
