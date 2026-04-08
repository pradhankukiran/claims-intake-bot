interface ClaimSummaryData {
  policyNumber: string;
  claimType: string;
  claimTypeLabel: string;
  incidentDate: string;
  description: string;
}

export function ClaimSummaryCard({ data }: { data: Record<string, unknown> }) {
  const d = data as unknown as ClaimSummaryData;

  return (
    <div className="border border-gray-200 border-l-4 border-l-amber-500 bg-white p-4 text-sm w-full">
      <div className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">
        Claim Summary — Please Review
      </div>
      <div className="space-y-2">
        <div className="flex justify-between">
          <span className="text-gray-500">Policy Number</span>
          <span className="text-gray-900 font-medium">{d.policyNumber}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">Claim Type</span>
          <span className="text-gray-900 font-medium">{d.claimTypeLabel || d.claimType}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-500">Incident Date</span>
          <span className="text-gray-900 font-medium">{d.incidentDate}</span>
        </div>
        <div className="border-t border-gray-100 pt-2 mt-2">
          <div className="text-gray-500 mb-1">Description</div>
          <div className="text-gray-900">{d.description}</div>
        </div>
      </div>
    </div>
  );
}
