'use client';

import { useState, useRef, useEffect } from 'react';
import { useWebSocket } from '@/hooks/useWebSocket';
import { ChatMessage } from './ChatMessage';

export const Chat = () => {
  const [input, setInput] = useState('');
  const { messages, currentMessage, isConnected, sendMessage, clearMessages } = useWebSocket(
    'ws://localhost:8000/ws'
  );
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, currentMessage]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim() && isConnected) {
      sendMessage(input.trim());
      setInput('');
    }
  };

  return (
    <div className="flex flex-col h-screen max-w-4xl mx-auto">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 p-4 flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-800">Chat với Gemini</h1>
        <div className="flex items-center gap-4">
          <span
            className={`text-sm ${
              isConnected ? 'text-green-600' : 'text-red-600'
            }`}
          >
            {isConnected ? '🟢 Connected' : '🔴 Disconnected'}
          </span>
          <button
            onClick={clearMessages}
            className="px-3 py-1 text-sm bg-gray-200 hover:bg-gray-300 rounded transition-colors"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 bg-gray-50">
        {messages.length === 0 && !currentMessage && (
          <div className="text-center text-gray-500 mt-8">
            Bắt đầu cuộc trò chuyện bằng cách gửi một message...
          </div>
        )}

        {messages.map((msg, index) => (
          <ChatMessage
            key={index}
            content={msg.content}
            isUser={msg.role === 'user'}
          />
        ))}

        {/* Streaming response */}
        {currentMessage && (
          <ChatMessage content={currentMessage} isStreaming={true} />
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Form */}
      <div className="bg-white border-t border-gray-200 p-4">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={isConnected ? 'Nhập message...' : 'Đang kết nối...'}
            disabled={!isConnected}
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
          />
          <button
            type="submit"
            disabled={!isConnected || !input.trim()}
            className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
          >
            Gửi
          </button>
        </form>
      </div>
    </div>
  );
};
