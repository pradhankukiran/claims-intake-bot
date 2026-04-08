import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import type { Claim, ClaimStatus, ClaimEvent } from '../types/claim';
import { useClaims } from '../hooks/useClaims';
import StatusBadge from '../components/claims/StatusBadge';

const validTransitions: Record<ClaimStatus, ClaimStatus[]> = {
  submitted: ['under_review'],
  under_review: ['approved', 'denied'],
  approved: ['closed'],
  denied: ['closed'],
  closed: [],
};

function formatClaimType(type: string): string {
  return type
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatEventType(type: string): string {
  return type
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

const currencyFmt = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

function FieldRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium text-gray-500 uppercase tracking-wider">
        {label}
      </dt>
      <dd className="mt-1 text-sm text-gray-900">{value}</dd>
    </div>
  );
}

function EventTimeline({ events }: { events: ClaimEvent[] }) {
  const sorted = [...events].sort(
    (a, b) =>
      new Date(b.occurredAtUtc).getTime() - new Date(a.occurredAtUtc).getTime(),
  );

  if (sorted.length === 0) {
    return (
      <p className="text-sm text-gray-500">No activity recorded yet.</p>
    );
  }

  return (
    <div className="relative">
      <div className="absolute left-2 top-2 bottom-2 w-px bg-gray-200" />
      <ul className="space-y-6">
        {sorted.map((event) => (
          <li key={event.id} className="relative pl-8">
            <div className="absolute left-0.5 top-1 h-3 w-3 border-2 border-gray-400 bg-white" />
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
              {formatEventType(event.eventType)}
            </p>
            <p className="mt-0.5 text-sm text-gray-900">{event.description}</p>
            <p className="mt-0.5 text-xs text-gray-400">
              {event.actor} &middot;{' '}
              {new Date(event.occurredAtUtc).toLocaleString()}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ClaimDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { loading, error, fetchClaim, updateStatus } = useClaims();
  const [claim, setClaim] = useState<Claim | null>(null);
  const [nextStatus, setNextStatus] = useState<ClaimStatus | ''>('');
  const [notes, setNotes] = useState('');
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (!id) return;
    void fetchClaim(Number(id)).then((data) => {
      if (data) {
        setClaim(data);
        const transitions = validTransitions[data.status];
        setNextStatus(transitions.length > 0 ? transitions[0] : '');
      }
    });
  }, [id, fetchClaim]);

  async function handleUpdateStatus() {
    if (!claim || !nextStatus) return;
    setUpdating(true);
    const ok = await updateStatus(claim.id, nextStatus, notes || undefined);
    if (ok) {
      const refreshed = await fetchClaim(claim.id);
      if (refreshed) {
        setClaim(refreshed);
        const transitions = validTransitions[refreshed.status];
        setNextStatus(transitions.length > 0 ? transitions[0] : '');
        setNotes('');
      }
    }
    setUpdating(false);
  }

  if (loading && !claim) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="h-6 w-6 animate-spin border-2 border-gray-300 border-t-gray-600" />
      </div>
    );
  }

  if (error && !claim) {
    return (
      <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        {error}
      </div>
    );
  }

  if (!claim) return null;

  const transitions = validTransitions[claim.status];

  return (
    <div>
      <Link
        to="/claims"
        className="inline-flex items-center text-sm text-gray-600 hover:text-gray-900 mb-6"
      >
        &larr; Back to Claims
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Claim Info */}
        <div className="lg:col-span-2 bg-white border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-xl font-semibold text-gray-900">
              {claim.claimNumber}
            </h1>
            <StatusBadge status={claim.status} />
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
            <FieldRow label="Policy Number" value={claim.policyNumber} />
            <FieldRow label="Holder Name" value={claim.holderName} />
            <FieldRow
              label="Claim Type"
              value={formatClaimType(claim.claimType)}
            />
            <FieldRow
              label="Incident Date"
              value={new Date(claim.incidentDate).toLocaleDateString()}
            />
            <FieldRow
              label="Reported Date"
              value={new Date(claim.reportedDate).toLocaleDateString()}
            />
            <FieldRow
              label="Estimated Amount"
              value={
                claim.estimatedAmount != null
                  ? currencyFmt.format(claim.estimatedAmount)
                  : '-'
              }
            />
          </dl>

          {claim.description && (
            <div className="mt-6">
              <dt className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                Description
              </dt>
              <dd className="mt-1 text-sm text-gray-900 whitespace-pre-wrap">
                {claim.description}
              </dd>
            </div>
          )}

          {/* Status Update */}
          {transitions.length > 0 && (
            <div className="mt-8 border-t border-gray-200 pt-6">
              <h2 className="text-sm font-semibold text-gray-900 mb-4">
                Update Status
              </h2>
              <div className="flex flex-col sm:flex-row gap-3">
                <select
                  value={nextStatus}
                  onChange={(e) =>
                    setNextStatus(e.target.value as ClaimStatus)
                  }
                  className="border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 focus:border-gray-500 focus:outline-none"
                >
                  {transitions.map((s) => (
                    <option key={s} value={s}>
                      {s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                    </option>
                  ))}
                </select>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Notes (optional)"
                  rows={1}
                  className="flex-1 border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 focus:border-gray-500 focus:outline-none resize-y"
                />
                <button
                  onClick={() => void handleUpdateStatus()}
                  disabled={updating || !nextStatus}
                  className="bg-gray-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                >
                  {updating ? 'Updating...' : 'Update Status'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Activity Timeline */}
        <div className="bg-white border border-gray-200 p-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-4">
            Activity Timeline
          </h2>
          <EventTimeline events={claim.events ?? []} />
        </div>
      </div>
    </div>
  );
}
