import type { QuickReplyButton } from '../../types/chat';

interface QuickRepliesProps {
  buttons: QuickReplyButton[];
  onSelect: (payload: string, title: string) => void;
  disabled: boolean;
}

export function QuickReplies({ buttons, onSelect, disabled }: QuickRepliesProps) {
  return (
    <div className="flex flex-wrap gap-2 mt-2">
      {buttons.map((btn, i) => (
        <button
          key={i}
          onClick={() => onSelect(btn.payload, btn.title)}
          disabled={disabled}
          className="border border-gray-300 px-3 py-1.5 text-sm text-gray-700 bg-white hover:bg-gray-50 hover:border-gray-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {btn.title}
        </button>
      ))}
    </div>
  );
}
