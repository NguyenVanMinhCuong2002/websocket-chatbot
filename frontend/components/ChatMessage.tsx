'use client';

interface ChatMessageProps {
  content: string;
  isUser?: boolean;
  isStreaming?: boolean;
}

export const ChatMessage = ({ content, isUser = false, isStreaming = false }: ChatMessageProps) => {
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      <div
        className={`max-w-[80%] rounded-lg px-4 py-2 ${
          isUser
            ? 'bg-blue-500 text-white'
            : 'bg-gray-200 text-gray-800'
        }`}
      >
        <p className="whitespace-pre-wrap break-words">
          {content}
          {isStreaming && (
            <span className="inline-block w-0.5 h-4 ml-1 bg-current animate-pulse">
              |
            </span>
          )}
        </p>
      </div>
    </div>
  );
};
