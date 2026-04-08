import type { ChatMessage } from '../../types/chat';

interface MessageBubbleProps {
  message: ChatMessage;
}

function formatTime(date: Date): string {
  const d = date instanceof Date ? date : new Date(date);
  const hours = d.getHours().toString().padStart(2, '0');
  const minutes = d.getMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.sender === 'user';

  return (
    <div className={isUser ? 'flex flex-col items-end' : 'flex flex-col items-start'}>
      <div
        className={[
          'px-3 py-2 text-sm max-w-[80%]',
          isUser ? 'ml-auto bg-gray-900 text-white' : 'mr-auto bg-gray-100 text-gray-900',
        ].join(' ')}
      >
        {message.text}
      </div>
      <span
        className={[
          'text-[10px] text-gray-400 mt-0.5',
          isUser ? 'text-right' : 'text-left',
        ].join(' ')}
      >
        {formatTime(message.timestamp)}
      </span>
    </div>
  );
}
