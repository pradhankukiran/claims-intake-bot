import { useState } from 'react';
import { useChat } from '../../hooks/useChat';
import { useAuthContext } from '../../context/AuthContext';
import { MessageList } from './MessageList';
import { ChatInput } from './ChatInput';

export function ChatWidget() {
  const [expanded, setExpanded] = useState(false);
  const { username } = useAuthContext();
  const { messages, sendMessage, isLoading } = useChat(username ?? 'anonymous');

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="fixed bottom-4 right-4 z-50 w-12 h-12 bg-gray-900 text-white shadow-lg hover:bg-gray-800 flex items-center justify-center rounded-full"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="currentColor"
          className="w-5 h-5"
        >
          <path
            fillRule="evenodd"
            d="M4.804 21.644A6.707 6.707 0 0 0 6 21.75a6.721 6.721 0 0 0 3.583-1.029c.774.182 1.584.279 2.417.279 5.322 0 9.75-3.97 9.75-8.5S17.322 4 12 4 2.25 7.97 2.25 12.5c0 2.12.853 4.058 2.254 5.544a.75.75 0 0 1 .3.6Z"
            clipRule="evenodd"
          />
        </svg>
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 w-80 h-[28rem] flex flex-col bg-white border border-gray-200 shadow-xl">
      {/* Header */}
      <div className="h-12 bg-gray-900 text-white px-4 flex items-center justify-between shrink-0">
        <span className="text-sm font-medium">Claims Assistant</span>
        <button
          type="button"
          onClick={() => setExpanded(false)}
          className="hover:opacity-75"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="w-4 h-4"
          >
            <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
          </svg>
        </button>
      </div>

      {/* Body */}
      <MessageList messages={messages} isLoading={isLoading} />

      {/* Footer */}
      <div className="border-t border-gray-200 p-2 shrink-0">
        <ChatInput onSend={sendMessage} disabled={isLoading} />
      </div>
    </div>
  );
}
