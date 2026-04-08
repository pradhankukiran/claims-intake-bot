import { useState } from 'react';
import type { ClaimListItem } from '../../types/claim';
import StatusBadge from './StatusBadge';

type SortKey = keyof ClaimListItem;
type SortDir = 'asc' | 'desc';

function formatClaimType(type: string): string {
  return type
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

const currencyFmt = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

function SortArrow({ active, direction }: { active: boolean; direction: SortDir }) {
  if (!active) return <span className="ml-1 text-gray-300">&uarr;</span>;
  return (
    <span className="ml-1">
      {direction === 'asc' ? '\u2191' : '\u2193'}
    </span>
  );
}

interface ClaimsTableProps {
  claims: ClaimListItem[];
  onRowClick: (id: number) => void;
}

const columns: { key: SortKey; label: string }[] = [
  { key: 'claimNumber', label: 'Claim #' },
  { key: 'policyNumber', label: 'Policy #' },
  { key: 'holderName', label: 'Holder' },
  { key: 'claimType', label: 'Type' },
  { key: 'status', label: 'Status' },
  { key: 'incidentDate', label: 'Incident Date' },
  { key: 'reportedDate', label: 'Reported' },
  { key: 'estimatedAmount', label: 'Amount' },
];

export default function ClaimsTable({ claims, onRowClick }: ClaimsTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('reportedDate');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  }

  const sorted = [...claims].sort((a, b) => {
    const aVal = a[sortKey] ?? '';
    const bVal = b[sortKey] ?? '';
    if (aVal < bVal) return sortDir === 'asc' ? -1 : 1;
    if (aVal > bVal) return sortDir === 'asc' ? 1 : -1;
    return 0;
  });

  if (claims.length === 0) {
    return (
      <div className="border border-gray-200 p-12 text-center text-sm text-gray-500">
        No claims found
      </div>
    );
  }

  return (
    <div className="overflow-x-auto border border-gray-200">
      <table className="w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                onClick={() => handleSort(col.key)}
                className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer select-none whitespace-nowrap"
              >
                {col.label}
                <SortArrow active={sortKey === col.key} direction={sortDir} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 bg-white">
          {sorted.map((claim) => (
            <tr
              key={claim.id}
              onClick={() => onRowClick(claim.id)}
              className="hover:bg-gray-50 cursor-pointer"
            >
              <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">
                {claim.claimNumber}
              </td>
              <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">
                {claim.policyNumber}
              </td>
              <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">
                {claim.holderName}
              </td>
              <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">
                {formatClaimType(claim.claimType)}
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                <StatusBadge status={claim.status} />
              </td>
              <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">
                {new Date(claim.incidentDate).toLocaleDateString()}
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
