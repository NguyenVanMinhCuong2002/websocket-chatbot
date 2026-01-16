'use client';

import { useState, useEffect, useRef, useCallback } from 'react';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface UseWebSocketReturn {
  messages: Message[];
  currentMessage: string;
  isConnected: boolean;
  sendMessage: (message: string) => void;
  clearMessages: () => void;
}

const STORAGE_KEY = 'chat_messages';

// Load messages từ localStorage
const loadMessagesFromStorage = (): Message[] => {
  if (typeof window === 'undefined') return [];
  
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch (error) {
    console.error('Error loading messages from localStorage:', error);
  }
  return [];
};

// Lưu messages vào localStorage
const saveMessagesToStorage = (messages: Message[]): void => {
  if (typeof window === 'undefined') return;
  
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
  } catch (error) {
    console.error('Error saving messages to localStorage:', error);
  }
};

export const useWebSocket = (url: string): UseWebSocketReturn => {
  // Khởi tạo với mảng rỗng để tránh hydration mismatch
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentMessage, setCurrentMessage] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const isStreamingRef = useRef(false);
  const currentMessageRef = useRef('');
  const streamTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const hasLoadedFromStorage = useRef(false);

  // Load messages từ localStorage chỉ một lần sau khi component mount (chỉ trên client)
  useEffect(() => {
    if (!hasLoadedFromStorage.current && typeof window !== 'undefined') {
      const storedMessages = loadMessagesFromStorage();
      if (storedMessages.length > 0) {
        setMessages(storedMessages);
      }
      hasLoadedFromStorage.current = true;
    }
  }, []);

  // Cập nhật ref khi currentMessage thay đổi
  useEffect(() => {
    currentMessageRef.current = currentMessage;
  }, [currentMessage]);

  // Lưu messages vào localStorage mỗi khi messages thay đổi (chỉ sau khi đã load từ storage)
  useEffect(() => {
    if (hasLoadedFromStorage.current) {
      saveMessagesToStorage(messages);
    }
  }, [messages]);

  useEffect(() => {
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      setIsConnected(true);
      console.log('WebSocket connected');
    };

    ws.onmessage = (event) => {
      // Clear timeout cũ nếu có
      if (streamTimeoutRef.current) {
        clearTimeout(streamTimeoutRef.current);
        streamTimeoutRef.current = null;
      }

      // Nếu đây là chunk đầu tiên của message mới
      if (!isStreamingRef.current) {
        isStreamingRef.current = true;
        setCurrentMessage('');
        currentMessageRef.current = '';
      }
      
      // Append chunk vào message hiện tại (không replace)
      setCurrentMessage((prev) => {
        const newMessage = prev + event.data;
        currentMessageRef.current = newMessage;
        return newMessage;
      });

      // Nếu không có chunk mới sau 1s, coi như stream đã kết thúc và lưu message
      streamTimeoutRef.current = setTimeout(() => {
        const messageToSave = currentMessageRef.current;
        if (messageToSave && messageToSave.trim() && isStreamingRef.current) {
          setMessages((prev) => {
            // Kiểm tra xem message đã được lưu chưa (tránh duplicate)
            const lastMessage = prev[prev.length - 1];
            if (lastMessage && lastMessage.role === 'assistant' && lastMessage.content === messageToSave) {
              return prev;
            }
            return [...prev, { role: 'assistant', content: messageToSave }];
          });
          setCurrentMessage('');
          currentMessageRef.current = '';
          isStreamingRef.current = false;
        }
        streamTimeoutRef.current = null;
      }, 1000); // Tăng timeout lên 1s để đảm bảo stream thực sự kết thúc
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    ws.onclose = () => {
      setIsConnected(false);
      
      // Nếu có timeout đang chờ, clear nó và lưu message ngay lập tức
      if (streamTimeoutRef.current) {
        clearTimeout(streamTimeoutRef.current);
        streamTimeoutRef.current = null;
      }
      
      // Nếu có currentMessage khi disconnect, lưu nó ngay lập tức
      const messageToSave = currentMessageRef.current;
      if (messageToSave && messageToSave.trim()) {
        setMessages((prev) => {
          // Kiểm tra xem message đã được lưu chưa (tránh duplicate)
          const lastMessage = prev[prev.length - 1];
          if (lastMessage && lastMessage.role === 'assistant' && lastMessage.content === messageToSave) {
            return prev;
          }
          return [...prev, { role: 'assistant', content: messageToSave }];
        });
        setCurrentMessage('');
        currentMessageRef.current = '';
      }
      
      isStreamingRef.current = false;
      console.log('WebSocket disconnected');
    };

    return () => {
      if (streamTimeoutRef.current) {
        clearTimeout(streamTimeoutRef.current);
      }
      if (ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    };
  }, [url]);

  const sendMessage = useCallback((message: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      // Nếu có currentMessage (response đang stream), lưu nó vào history trước
      if (currentMessage) {
        setMessages((prev) => [...prev, { role: 'assistant', content: currentMessage }]);
      }
      
      // Lưu message của user vào history
      setMessages((prev) => [...prev, { role: 'user', content: message }]);
      
      // Reset current message và bắt đầu stream mới
      setCurrentMessage('');
      isStreamingRef.current = false;
      
      // Gửi message mới
      wsRef.current.send(message);
    }
  }, [currentMessage]);

  const clearMessages = useCallback(() => {
    setMessages([]);
    setCurrentMessage('');
    currentMessageRef.current = '';
    isStreamingRef.current = false;
    if (streamTimeoutRef.current) {
      clearTimeout(streamTimeoutRef.current);
      streamTimeoutRef.current = null;
    }
    // Xóa localStorage
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  // Cleanup khi component unmount: lưu message nếu có
  useEffect(() => {
    return () => {
      if (streamTimeoutRef.current) {
        clearTimeout(streamTimeoutRef.current);
      }
      // Lưu message khi unmount nếu có
      const messageToSave = currentMessageRef.current;
      if (messageToSave && messageToSave.trim()) {
        // Lưu vào localStorage trực tiếp vì setState không hoạt động khi unmount
        const currentMessages = loadMessagesFromStorage();
        const lastMessage = currentMessages[currentMessages.length - 1];
        if (!lastMessage || lastMessage.role !== 'assistant' || lastMessage.content !== messageToSave) {
          const newMessages: Message[] = [...currentMessages, { role: 'assistant' as const, content: messageToSave }];
          saveMessagesToStorage(newMessages);
        }
      }
    };
  }, []);

  return {
    messages,
    currentMessage,
    isConnected,
    sendMessage,
    clearMessages,
  };
};
