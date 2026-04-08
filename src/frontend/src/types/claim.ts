export type ClaimStatus = 'submitted' | 'under_review' | 'approved' | 'denied' | 'closed';

export interface Claim {
  id: number;
  claimNumber: string;
  policyNumber: string;
  holderName: string;
  claimType: string;
  status: ClaimStatus;
  description: string;
  incidentDate: string;
  reportedDate: string;
  estimatedAmount?: number;
  events?: ClaimEvent[];
}

export interface ClaimEvent {
  id: number;
  eventType: string;
  description: string;
  actor: string;
  occurredAtUtc: string;
}

export interface ClaimListItem {
  id: number;
  claimNumber: string;
  policyNumber: string;
  holderName: string;
  claimType: string;
  status: ClaimStatus;
  incidentDate: string;
  reportedDate: string;
  estimatedAmount?: number;
}
