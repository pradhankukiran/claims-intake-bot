import type { ChatMessage } from '../../types/chat';
import { RichMessage } from './RichMessage';
import { QuickReplies } from './QuickReplies';

interface MessageBubbleProps {
  message: ChatMessage;
  isLastBotMessage: boolean;
  onQuickReply?: (payload: string, title: string) => void;
  buttonsDisabled: boolean;
}

function formatTime(date: Date): string {
  const d = date instanceof Date ? date : new Date(date);
  const hours = d.getHours().toString().padStart(2, '0');
  const minutes = d.getMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function MessageBubble({ message, isLastBotMessage, onQuickReply, buttonsDisabled }: MessageBubbleProps) {
  const isUser = message.sender === 'user';
  const hasRichContent = message.custom && message.custom.type !== 'progress';
  const hasText = !!message.text;
  const hasButtons = !!message.buttons?.length && isLastBotMessage;

  // Skip progress-only messages
  if (!hasText && message.custom?.type === 'progress') return null;

  return (
    <div className={isUser ? 'flex flex-col items-end' : 'flex flex-col items-start'}>
      {/* Rich content card */}
      {hasRichContent && (
        <div className={`${isUser ? 'ml-auto' : 'mr-auto'} max-w-[90%]`}>
          <RichMessage message={message} />
        </div>
      )}

      {/* Text bubble */}
      {hasText && (
        <div
          className={[
            'px-3 py-2 text-sm',
            hasRichContent ? 'max-w-[90%] mt-1' : 'max-w-[80%]',
            isUser ? 'ml-auto bg-gray-900 text-white' : 'mr-auto bg-gray-100 text-gray-900',
          ].join(' ')}
        >
          {message.text}
        </div>
      )}

      {/* Quick reply buttons */}
      {hasButtons && onQuickReply && (
        <div className="mr-auto">
          <QuickReplies
            buttons={message.buttons!}
            onSelect={onQuickReply}
            disabled={buttonsDisabled}
          />
        </div>
      )}

      {/* Timestamp */}
      {(hasText || hasRichContent) && (
        <span className={`text-[10px] text-gray-400 mt-0.5 ${isUser ? 'text-right' : 'text-left'}`}>
          {formatTime(message.timestamp)}
        </span>
      )}
    </div>
  );
}
