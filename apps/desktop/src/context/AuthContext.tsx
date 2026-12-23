import React, { createContext, useContext, useState, ReactNode } from 'react';
import axios from 'axios';
import { jwtDecode } from 'jwt-decode';

interface AuthContextProps {
  token: string | null;
  role: string | null;
  fullName: string | null;
  mustChangePassword: boolean;
  ready: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => void;
}

interface JwtPayload {
  sub: string;
  role: string;
  exp: number;
  iat: number;
}

const AuthContext = createContext<AuthContextProps | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(
    localStorage.getItem('jwt') ?? null
  );
  const [role, setRole] = useState<string | null>(null);
  const [fullName, setFullName] = useState<string | null>(null);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [ready, setReady] = useState(false);

  // Validate persisted sessions against the server on refresh. A stale token must
  // never leave a signed-in shell rendered after deactivation or expiry.
  React.useEffect(() => {
    let cancelled = false;
    const restore = async () => {
      if (!token) { setRole(null); setFullName(null); setMustChangePassword(false); setReady(true); return; }
      try {
        const payload = jwtDecode<JwtPayload>(token);
        if (payload.exp * 1000 <= Date.now()) throw new Error('Session expired');
        const response = await axios.get<{ role: string; fullName: string; mustChangePassword: boolean }>(`${import.meta.env.DEV ? '/api' : ''}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!cancelled) { setRole(response.data.role); setFullName(response.data.fullName || null); setMustChangePassword(response.data.mustChangePassword); }
      } catch {
        if (!cancelled) {
          localStorage.removeItem('jwt');
          setToken(null); setRole(null); setFullName(null); setMustChangePassword(false);
        }
      } finally { if (!cancelled) setReady(true); }
    };
    setReady(false);
    void restore();
    return () => { cancelled = true; };
  }, [token]);

  const login = async (identifier: string, password: string) => {
    const resp = await axios.post<{ token: string }>(`${import.meta.env.DEV ? '/api' : ''}/auth/login`, {
      identifier,
      password,
    });
    const jwt = resp.data.token;
    setToken(jwt);
    localStorage.setItem('jwt', jwt);
    // decode role immediately
    const payload = jwtDecode<JwtPayload>(jwt);
    setRole(payload.role);
    const me = await axios.get<{ fullName: string; mustChangePassword: boolean }>(`${import.meta.env.DEV ? '/api' : ''}/auth/me`, { headers: { Authorization: `Bearer ${jwt}` } });
    setFullName(me.data.fullName || null);
    setMustChangePassword(me.data.mustChangePassword);
  };

  const logout = () => {
    setToken(null);
    setRole(null);
    setFullName(null);
    setMustChangePassword(false);
    localStorage.removeItem('jwt');
  };

  return (
    <AuthContext.Provider value={{ token, role, fullName, mustChangePassword, ready, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextProps => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
