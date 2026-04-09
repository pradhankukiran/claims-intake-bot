import type { RasaResponse } from '../types/chat';

const API_BASE = import.meta.env.VITE_API_URL || '';

export async function sendMessage(sender: string, message: string): Promise<RasaResponse[]> {
  const token = localStorage.getItem('claims_token');

  const res = await fetch(`${API_BASE}/api/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ sender, message }),
  });

  if (!res.ok) {
    throw new Error(`Chat request failed: ${res.status}`);
  }

  return res.json();
}
