import type { ClaimStatus } from '../../types/claim';

const statusStyles: Record<ClaimStatus, string> = {
  submitted: 'bg-blue-50 text-blue-700 border-blue-200',
  under_review: 'bg-amber-50 text-amber-700 border-amber-200',
  approved: 'bg-green-50 text-green-700 border-green-200',
  denied: 'bg-red-50 text-red-700 border-red-200',
  closed: 'bg-gray-50 text-gray-600 border-gray-200',
};

function formatStatus(status: ClaimStatus): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function StatusBadge({ status }: { status: ClaimStatus }) {
  return (
    <span
      className={`inline-flex px-2 py-0.5 text-xs font-medium border ${statusStyles[status]}`}
    >
      {formatStatus(status)}
    </span>
  );
}
