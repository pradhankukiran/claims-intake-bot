import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ClaimListItem } from '../types/claim';
import { useClaims } from '../hooks/useClaims';
import StatusBadge from '../components/claims/StatusBadge';

const currencyFmt = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

function StatCard({
  label,
  count,
  accent,
}: {
  label: string;
  count: number;
  accent: string;
}) {
  return (
    <div
      className={`bg-white border border-gray-200 border-l-4 p-5 ${accent}`}
    >
      <p className="text-2xl font-semibold text-gray-900">{count}</p>
      <p className="text-sm text-gray-500 mt-1">{label}</p>
    </div>
  );
}

function RecentClaimsTable({
  claims,
  onRowClick,
}: {
  claims: ClaimListItem[];
  onRowClick: (id: number) => void;
}) {
  return (
    <div className="overflow-x-auto border border-gray-200">
      <table className="w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Claim #
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Holder
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Status
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Reported
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Amount
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 bg-white">
          {claims.map((claim) => (
            <tr
              key={claim.id}
              onClick={() => onRowClick(claim.id)}
              className="hover:bg-gray-50 cursor-pointer"
            >
              <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">
                {claim.claimNumber}
              </td>
              <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">
                {claim.holderName}
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                <StatusBadge status={claim.status} />
              </td>
              <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">
                {new Date(claim.reportedDate).toLocaleDateString()}
              </td>
              <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">
                {claim.estimatedAmount != null
                  ? currencyFmt.format(claim.estimatedAmount)
                  : '-'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { claims, loading, fetchClaims } = useClaims();

  useEffect(() => {
    void fetchClaims();
  }, [fetchClaims]);

  const totalCount = claims.length;
  const submittedCount = claims.filter((c) => c.status === 'submitted').length;
  const reviewCount = claims.filter((c) => c.status === 'under_review').length;
  const approvedCount = claims.filter((c) => c.status === 'approved').length;

  const recentClaims = [...claims]
    .sort(
      (a, b) =>
        new Date(b.reportedDate).getTime() - new Date(a.reportedDate).getTime(),
    )
    .slice(0, 5);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="h-6 w-6 animate-spin border-2 border-gray-300 border-t-gray-600" />
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Dashboard</h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          label="Total Claims"
          count={totalCount}
          accent="border-l-blue-500"
        />
        <StatCard
          label="Submitted"
          count={submittedCount}
          accent="border-l-amber-500"
        />
        <StatCard
          label="Under Review"
          count={reviewCount}
          accent="border-l-purple-500"
        />
        <StatCard
          label="Approved"
          count={approvedCount}
          accent="border-l-green-500"
        />
      </div>

      <h2 className="text-sm font-semibold text-gray-900 mb-3">
        Recent Claims
      </h2>
      {recentClaims.length > 0 ? (
        <RecentClaimsTable
          claims={recentClaims}
          onRowClick={(id) => navigate(`/claims/${id}`)}
        />
      ) : (
        <div className="border border-gray-200 p-12 text-center text-sm text-gray-500">
          No claims found
        </div>
      )}
    </div>
  );
}
