import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ClaimStatus } from '../types/claim';
import { useClaims } from '../hooks/useClaims';
import ClaimsTable from '../components/claims/ClaimsTable';

const statusOptions: { value: string; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'approved', label: 'Approved' },
  { value: 'denied', label: 'Denied' },
  { value: 'closed', label: 'Closed' },
];

export default function ClaimsPage() {
  const navigate = useNavigate();
  const { claims, loading, error, fetchClaims } = useClaims();
  const [statusFilter, setStatusFilter] = useState<ClaimStatus | ''>('');

  useEffect(() => {
    void fetchClaims(statusFilter || undefined);
  }, [fetchClaims, statusFilter]);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-900">Claims</h1>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ClaimStatus | '')}
          className="border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 focus:border-gray-500 focus:outline-none"
        >
          {statusOptions.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-12">
          <div className="h-6 w-6 animate-spin border-2 border-gray-300 border-t-gray-600" />
        </div>
      )}

      {error && (
        <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {!loading && !error && (
        <ClaimsTable
          claims={claims}
          onRowClick={(id) => navigate(`/claims/${id}`)}
        />
      )}
    </div>
  );
}
