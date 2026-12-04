import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const AuthContext = createContext(null);
async function request(path, options = {}) {
  const base = String(import.meta.env.VITE_ADMIN_API_URL || '').replace(/\/$/, '');
  let response;
  try {
    response = await fetch(`${base}${path}`, { credentials: 'include', ...options, headers: { 'Content-Type': 'application/json', ...options.headers } });
  } catch {
    throw new Error('No se pudo conectar con el servicio de acceso. Ejecutá "npm run dev" desde la carpeta principal y volvé a intentarlo.');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message || 'No se pudo completar la solicitud.');
  return body;
}

export function AdminAuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => { let active = true; request('/api/auth/me').then(data => { if (active) setUser(data.user); }).catch(() => { if (active) setUser(null); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  const login = async (email, password) => { const data = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }); setUser(data.user); return data.user; };
  const logout = async () => { try { await request('/api/auth/logout', { method: 'POST' }); } finally { setUser(null); } };
  const value = useMemo(() => ({ user, loading, login, logout }), [user, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAdminAuth() { const value = useContext(AuthContext); if (!value) throw new Error('useAdminAuth debe usarse dentro de AdminAuthProvider.'); return value; }
