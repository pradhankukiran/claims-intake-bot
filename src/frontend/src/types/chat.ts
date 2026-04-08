export interface ChatMessage {
  id: string;
  text: string;
  sender: 'user' | 'bot';
  timestamp: Date;
}

export interface RasaResponse {
  recipient_id: string;
  text: string;
}
