interface PolicyInfoData {
  policyNumber: string;
  holderName: string;
  policyType: string;
  isActive: boolean;
}

export function PolicyInfoCard({ data }: { data: Record<string, unknown> }) {
  const d = data as unknown as PolicyInfoData;

  return (
    <div className="border border-gray-200 border-l-4 border-l-blue-500 bg-white p-3 text-sm w-full">
      <div className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2">
        Policy Verified
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1">
        <div className="text-gray-500">Policy</div>
        <div className="text-gray-900 font-medium">{d.policyNumber}</div>
        <div className="text-gray-500">Holder</div>
        <div className="text-gray-900">{d.holderName}</div>
        <div className="text-gray-500">Type</div>
        <div className="text-gray-900 capitalize">{d.policyType}</div>
        <div className="text-gray-500">Status</div>
        <div>
          {d.isActive ? (
            <span className="inline-flex items-center px-1.5 py-0.5 text-xs font-medium bg-green-50 text-green-700 border border-green-200">
              Active
            </span>
          ) : (
            <span className="inline-flex items-center px-1.5 py-0.5 text-xs font-medium bg-red-50 text-red-700 border border-red-200">
              Inactive
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
