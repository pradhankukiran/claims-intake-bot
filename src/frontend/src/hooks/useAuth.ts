import { useState, useCallback } from 'react';
import type { AuthState } from '../types/auth';
import * as authService from '../services/auth';

function parseToken(token: string): { username: string; role: string } | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return {
      username: payload['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'] || payload.unique_name || payload.sub || '',
      role: payload['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] || payload.role || '',
    };
  } catch {
    return null;
  }
}

function loadFromStorage(): AuthState {
  const token = localStorage.getItem('claims_token');
  if (!token) return { token: null, username: null, role: null, isAuthenticated: false };

  const parsed = parseToken(token);
  if (!parsed) {
    localStorage.removeItem('claims_token');
    return { token: null, username: null, role: null, isAuthenticated: false };
  }

  return { token, username: parsed.username, role: parsed.role, isAuthenticated: true };
}

export function useAuth() {
  const [state, setState] = useState<AuthState>(loadFromStorage);

  const login = useCallback(async (username: string, password: string) => {
    const res = await authService.login({ username, password });
    localStorage.setItem('claims_token', res.token);
    setState({
      token: res.token,
      username: res.username,
      role: res.role,
      isAuthenticated: true,
    });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('claims_token');
    setState({ token: null, username: null, role: null, isAuthenticated: false });
  }, []);

  return { ...state, login, logout };
}
