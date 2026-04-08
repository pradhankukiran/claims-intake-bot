import type { ChatMessage } from '../../types/chat';
import { ClaimSummaryCard } from './ClaimSummaryCard';
import { ClaimSubmittedCard } from './ClaimSubmittedCard';
import { PolicyInfoCard } from './PolicyInfoCard';

export function RichMessage({ message }: { message: ChatMessage }) {
  if (!message.custom) return null;

  switch (message.custom.type) {
    case 'claim_summary':
      return <ClaimSummaryCard data={message.custom.data} />;
    case 'claim_submitted':
      return <ClaimSubmittedCard data={message.custom.data} />;
    case 'policy_info':
      return <PolicyInfoCard data={message.custom.data} />;
    case 'progress':
      return null; // Progress is rendered in the side panel
    default:
      return null;
  }
}
