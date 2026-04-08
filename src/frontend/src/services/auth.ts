import type { LoginRequest, LoginResponse } from '../types/auth';

const API_BASE = import.meta.env.VITE_API_URL || '';

export async function login(req: LoginRequest): Promise<LoginResponse> {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: 'Login failed' }));
    throw new Error(body.error || 'Invalid credentials');
  }

  return res.json();
}
