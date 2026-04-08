import { useState, useCallback, useRef } from 'react';
import type { ChatMessage } from '../types/chat';
import { sendMessage as sendChatMessage } from '../services/chat';

export function useChat(userId: string) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      text: "Hello! I'm the MGA Claims Assistant. I can help you file a new claim. Just say 'I want to file a claim' to get started.",
      sender: 'bot',
      timestamp: new Date(),
    },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const idCounter = useRef(0);

  const sendMessage = useCallback(async (text: string) => {
    const userMsg: ChatMessage = {
      id: `user-${++idCounter.current}`,
      text,
      sender: 'user',
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const responses = await sendChatMessage(userId, text);
      const botMessages: ChatMessage[] = responses.map((r, i) => ({
        id: `bot-${idCounter.current}-${i}`,
        text: r.text,
        sender: 'bot' as const,
        timestamp: new Date(),
      }));
      setMessages(prev => [...prev, ...botMessages]);
    } catch (err) {
      setMessages(prev => [
        ...prev,
        {
          id: `error-${idCounter.current}`,
          text: 'Sorry, I could not process your message. Please try again.',
          sender: 'bot',
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  const clearChat = useCallback(() => {
    setMessages([{
      id: 'welcome',
      text: "Hello! I'm the MGA Claims Assistant. I can help you file a new claim. Just say 'I want to file a claim' to get started.",
      sender: 'bot',
      timestamp: new Date(),
    }]);
  }, []);

  return { messages, sendMessage, isLoading, clearChat };
}
