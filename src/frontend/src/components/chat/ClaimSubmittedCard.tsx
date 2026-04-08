import { Link } from 'react-router-dom';

interface ClaimSubmittedData {
  claimNumber: string;
  policyNumber: string;
  claimType: string;
  claimTypeLabel: string;
  incidentDate: string;
}

export function ClaimSubmittedCard({ data }: { data: Record<string, unknown> }) {
  const d = data as unknown as ClaimSubmittedData;

  return (
    <div className="border border-gray-200 border-l-4 border-l-green-500 bg-white p-4 text-sm w-full">
      <div className="flex items-center gap-2 mb-3">
        <svg className="w-5 h-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span className="text-xs font-medium text-green-700 uppercase tracking-wider">
          Claim Submitted Successfully
        </span>
      </div>
      <div className="text-lg font-semibold text-gray-900 mb-3">{d.claimNumber}</div>
      <div className="space-y-1 text-gray-600">
        <div>Policy: {d.policyNumber}</div>
        <div>Type: {d.claimTypeLabel || d.claimType}</div>
        <div>Incident: {d.incidentDate}</div>
      </div>
      <div className="mt-4 pt-3 border-t border-gray-100">
        <Link
          to="/claims"
          className="text-sm font-medium text-gray-900 hover:text-gray-700 underline underline-offset-2"
        >
          View in Claims Dashboard
        </Link>
      </div>
    </div>
  );
}
