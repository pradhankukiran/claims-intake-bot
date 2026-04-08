import { useRef, useEffect } from 'react';
import type { ChatMessage } from '../../types/chat';
import { MessageBubble } from './MessageBubble';

interface MessageListProps {
  messages: ChatMessage[];
  isLoading: boolean;
  onQuickReply?: (payload: string, title: string) => void;
}

function TypingIndicator() {
  return (
    <div className="flex items-start">
      <div className="bg-gray-100 px-3 py-2 flex space-x-1 items-center">
        <span className="w-1.5 h-1.5 bg-gray-400 animate-pulse" style={{ borderRadius: '50%' }} />
        <span className="w-1.5 h-1.5 bg-gray-400 animate-pulse [animation-delay:150ms]" style={{ borderRadius: '50%' }} />
        <span className="w-1.5 h-1.5 bg-gray-400 animate-pulse [animation-delay:300ms]" style={{ borderRadius: '50%' }} />
      </div>
    </div>
  );
}

export function MessageList({ messages, isLoading, onQuickReply }: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // Find the last bot message index (for showing buttons only on it)
  const lastBotIndex = messages.reduce((acc, msg, i) => msg.sender === 'bot' ? i : acc, -1);

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-3">
      {messages.map((msg, i) => (
        <MessageBubble
          key={msg.id}
          message={msg}
          isLastBotMessage={i === lastBotIndex}
          onQuickReply={onQuickReply}
          buttonsDisabled={isLoading}
        />
      ))}
      {isLoading && <TypingIndicator />}
      <div ref={bottomRef} />
    </div>
  );
}
