import { useState, useCallback } from 'react';
import type { Claim, ClaimListItem } from '../types/claim';
import { apiFetch } from '../services/api';

export function useClaims() {
  const [claims, setClaims] = useState<ClaimListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchClaims = useCallback(async (status?: string) => {
    setLoading(true);
    setError(null);
    try {
      const params = status ? `?status=${status}` : '';
      const data = await apiFetch<ClaimListItem[]>(`/api/claims${params}`);
      setClaims(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load claims');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchClaim = useCallback(async (id: number): Promise<Claim | null> => {
    try {
      return await apiFetch<Claim>(`/api/claims/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load claim');
      return null;
    }
  }, []);

  const updateStatus = useCallback(async (id: number, status: string, notes?: string): Promise<boolean> => {
    try {
      await apiFetch(`/api/claims/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, notes }),
      });
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status');
      return false;
    }
  }, []);

  return { claims, loading, error, fetchClaims, fetchClaim, updateStatus };
}
