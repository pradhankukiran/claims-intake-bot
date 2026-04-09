import { useState, useCallback, useRef, useEffect } from 'react';
import type { ChatMessage, FnolProgress, FnolStep } from '../types/chat';
import { sendMessage as sendChatMessage } from '../services/chat';

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  text: "Hello! I'm the Claims Intake Assistant. I can help you file a new claim. Just say **\"I want to file a claim\"** to get started.",
  sender: 'bot',
  timestamp: new Date(),
};

const DEFAULT_STEPS: FnolStep[] = [
  { key: 'policy_number', label: 'Policy Number', status: 'pending' },
  { key: 'incident_date', label: 'Incident Date', status: 'pending' },
  { key: 'claim_description', label: 'Description', status: 'pending' },
  { key: 'claim_type', label: 'Claim Type', status: 'pending' },
  { key: 'confirmation', label: 'Confirmation', status: 'pending' },
  { key: 'submitted', label: 'Submitted', status: 'pending' },
];

function getStorageKey(userId: string) {
  return `claims_chat_${userId}`;
}

function loadMessages(userId: string): ChatMessage[] {
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return [WELCOME_MESSAGE];
    const parsed = JSON.parse(raw) as ChatMessage[];
    return parsed.map(m => ({ ...m, timestamp: new Date(m.timestamp) }));
  } catch {
    return [WELCOME_MESSAGE];
  }
}

function saveMessages(userId: string, messages: ChatMessage[]) {
  try {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(messages));
  } catch {
    // localStorage full or unavailable
  }
}

function buildProgress(data: Record<string, unknown>): FnolProgress {
  const steps = (data.steps as string[]) || DEFAULT_STEPS.map(s => s.key);
  const stepLabels = (data.stepLabels as Record<string, string>) || {};
  const currentStep = (data.currentStep as string) || '';
  const completed = (data.completed as Record<string, string>) || {};

  const fnolSteps: FnolStep[] = steps.map(key => {
    const isComplete = key in completed;
    const isActive = key === currentStep && !isComplete;
    return {
      key,
      label: stepLabels[key] || key,
      value: completed[key],
      status: isComplete ? 'complete' : isActive ? 'active' : 'pending',
    };
  });

  return { steps: fnolSteps, currentStep };
}

export function useChat(userId: string) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadMessages(userId));
  const [isLoading, setIsLoading] = useState(false);
  const [fnolProgress, setFnolProgress] = useState<FnolProgress>({
    steps: DEFAULT_STEPS,
    currentStep: '',
  });
  const idCounter = useRef(0);

  // Persist messages to localStorage
  useEffect(() => {
    saveMessages(userId, messages);
  }, [userId, messages]);

  const processResponses = useCallback((responses: { text?: string; custom?: ChatMessage['custom']; buttons?: ChatMessage['buttons'] }[]) => {
    const botMessages: ChatMessage[] = responses
      .filter(r => r.text || r.custom)
      .map((r, i) => ({
        id: `bot-${idCounter.current}-${i}`,
        sender: 'bot' as const,
        timestamp: new Date(),
        text: r.text,
        custom: r.custom,
        buttons: r.buttons,
      }));

    // Extract progress updates
    const progressMsg = responses.find(r => r.custom?.type === 'progress');
    if (progressMsg?.custom?.data) {
      setFnolProgress(buildProgress(progressMsg.custom.data as Record<string, unknown>));
    }

    setMessages(prev => [...prev, ...botMessages]);
  }, []);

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
      processResponses(responses);
    } catch {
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
  }, [userId, processResponses]);

  const sendQuickReply = useCallback(async (payload: string, displayTitle: string) => {
    const userMsg: ChatMessage = {
      id: `user-${++idCounter.current}`,
      text: displayTitle,
      sender: 'user',
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);

    try {
      const responses = await sendChatMessage(userId, payload);
      processResponses(responses);
    } catch {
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
  }, [userId, processResponses]);

  const clearChat = useCallback(() => {
    setMessages([{ ...WELCOME_MESSAGE, timestamp: new Date() }]);
    setFnolProgress({ steps: DEFAULT_STEPS, currentStep: '' });
    localStorage.removeItem(getStorageKey(userId));
  }, [userId]);

  return { messages, sendMessage, sendQuickReply, isLoading, clearChat, fnolProgress };
}
