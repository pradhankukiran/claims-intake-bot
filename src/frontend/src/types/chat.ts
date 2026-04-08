export type RichPayloadType =
  | 'claim_summary'
  | 'claim_submitted'
  | 'policy_info'
  | 'progress';

export interface RichPayload {
  type: RichPayloadType;
  data: Record<string, unknown>;
}

export interface QuickReplyButton {
  title: string;
  payload: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  timestamp: Date;
  text?: string;
  custom?: RichPayload;
  buttons?: QuickReplyButton[];
}

export interface RasaResponse {
  recipient_id: string;
  text?: string;
  custom?: RichPayload;
  buttons?: QuickReplyButton[];
}

export interface FnolStep {
  key: string;
  label: string;
  value?: string;
  status: 'pending' | 'active' | 'complete';
}

export interface FnolProgress {
  steps: FnolStep[];
  currentStep: string;
}
