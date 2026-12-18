// client/src/context/AuthContext.jsx
import { useState, useEffect, useCallback } from 'react';
import { fetchCurrentUser } from '../api/auth';
import { AuthContext } from './contexts';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('sv_token') || '');
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('sv_user') || 'null');
    } catch {
      return null;
    }
  });
  const [verifying, setVerifying] = useState(() => Boolean(localStorage.getItem('sv_token')));

  const login = useCallback((userData, authToken) => {
    setUser(userData);
    setToken(authToken);
    localStorage.setItem('sv_user', JSON.stringify(userData));
    localStorage.setItem('sv_token', authToken);
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setToken('');
    localStorage.removeItem('sv_user');
    localStorage.removeItem('sv_token');
  }, []);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;
    fetchCurrentUser()
      .then((data) => {
        if (cancelled) return;
        if (data?.user) {
          setUser(data.user);
          localStorage.setItem('sv_user', JSON.stringify(data.user));
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err.response?.status === 401) {
          logout();
        }
      })
      .finally(() => {
        if (!cancelled) setVerifying(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, logout]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        verifying: Boolean(token) && verifying,
        isAuthenticated: Boolean(token && user),
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}