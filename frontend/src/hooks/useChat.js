import { useContext } from 'react';
import { ChatContext } from '../state/ChatContext';
import { SandboxContext } from '../state/SandboxContext';
import { invokeAI } from '../services/aiService';
import { useAuth } from '../context/AuthContext';

export function useChat() {
  const { messages, addMessage, isStreaming, setIsStreaming, currentSteps, setCurrentSteps,
    activeRequest } = useContext(ChatContext);
  const { sandboxId } = useContext(SandboxContext);
  const { user } = useAuth();
  const storageKey = user && sandboxId ? `banao.pending.${user.id}.${sandboxId}` : null;
  let pending;
  try { pending = JSON.parse(localStorage.getItem(storageKey)); } catch { /* No saved request. */ }

  async function sendMessage(text, onFilesUpdated, resume = false) {
    if (!text?.trim() || !storageKey || activeRequest.current) return false;
    const record = JSON.stringify({ id: crypto.randomUUID(), text });
    localStorage.setItem(storageKey, record);
    const controller = new AbortController();
    activeRequest.current = controller;
    setIsStreaming(true);
    setCurrentSteps([]);
    try {
      const completed = await invokeAI(text, sandboxId, step => {
        setCurrentSteps(prev => [...prev, step]);
        if (step.type === 'update_success') {
          onFilesUpdated?.();
        }
      }, controller, { resume });
      if (completed && localStorage.getItem(storageKey) === record) localStorage.removeItem(storageKey);
      if (completed) addMessage({ role: 'assistant', content: 'Finished processing.', id: Date.now() });
      return completed;
    } catch {
      return false;
    } finally {
      activeRequest.current = null;
      setIsStreaming(false);
    }
  }

  function stopStreaming() {
    activeRequest.current?.abort();
  }

  const continueRun = onFilesUpdated => sendMessage(pending?.text, onFilesUpdated, true);
  return { messages, sendMessage, isStreaming, currentSteps, stopStreaming, pending, continueRun };
}
