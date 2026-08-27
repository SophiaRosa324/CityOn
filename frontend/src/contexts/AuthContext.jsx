import { createContext, useContext, useState, useCallback } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ca_user')); } catch { return null; }
  });

  const login = useCallback((token, userData) => {
    localStorage.setItem('ca_token', token);
    localStorage.setItem('ca_user',  JSON.stringify(userData));
    setUser(userData);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('ca_token');
    localStorage.removeItem('ca_user');
    setUser(null);
  }, []);

  const isAdmin = ['admin', 'super_admin'].includes(user?.papel);
  const isSuperAdmin = user?.papel === 'super_admin';
  const isLogged = !!user;

  return (
    <AuthContext.Provider value={{ user, login, logout, isAdmin, isSuperAdmin, isLogged }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>');
  return ctx;
}
