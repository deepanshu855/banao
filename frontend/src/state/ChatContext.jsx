import React, { createContext, useEffect, useRef, useState } from 'react';

export const ChatContext = createContext();

export function ChatProvider({ children }) {
  const [messages, setMessages] = useState([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [currentSteps, setCurrentSteps] = useState([]);
  const activeRequest = useRef(null);
  useEffect(() => {
    const stop = () => activeRequest.current?.abort();
    window.addEventListener('pagehide', stop);
    return () => {
      window.removeEventListener('pagehide', stop);
      stop();
    };
  }, []);
  const [originalRequests, setOriginalRequests] = useState({});
  
  const addMessage = (msg) => setMessages(prev => [...prev, msg]);
  
  return (
    <ChatContext.Provider value={{
      messages, setMessages, addMessage,
      isStreaming, setIsStreaming,
      currentSteps, setCurrentSteps,
      activeRequest, originalRequests, setOriginalRequests
    }}>
      {children}
    </ChatContext.Provider>
  );
}
