import { useAuthContext } from '../context/AuthContext';
import { useChat } from '../hooks/useChat';
import { MessageList } from '../components/chat/MessageList';
import { ChatInput } from '../components/chat/ChatInput';
import { ProgressPanel } from '../components/chat/ProgressPanel';

export default function ChatPage() {
  const { username } = useAuthContext();
  const { messages, sendMessage, sendQuickReply, isLoading, clearChat, fnolProgress } = useChat(
    username || 'anonymous',
  );

  return (
    <div className="flex h-[calc(100vh-3.5rem)]">
      {/* Chat panel */}
      <div className="flex-[3] flex flex-col min-w-0">
        <div className="flex-1 overflow-hidden flex flex-col">
          <MessageList
            messages={messages}
            isLoading={isLoading}
            onQuickReply={sendQuickReply}
          />
        </div>
        <div className="border-t border-gray-200 p-3">
          <ChatInput onSend={sendMessage} disabled={isLoading} />
        </div>
      </div>

      {/* Progress panel */}
      <div className="flex-[2] border-l border-gray-200 bg-gray-50 p-6 overflow-y-auto hidden lg:block">
        <ProgressPanel progress={fnolProgress} />

        <div className="mt-8 pt-6 border-t border-gray-200">
          <button
            onClick={clearChat}
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            Clear conversation
          </button>
        </div>
      </div>
    </div>
  );
}
