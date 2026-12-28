import React, { useState } from 'react';
import { useChat } from '../../hooks/useChat';
import { useSandbox } from '../../hooks/useSandbox';
import axiosClient from '../../services/axiosClient';
import { useFiles } from '../../hooks/useFiles';
import { Sparkles, StopCircle, Send } from 'lucide-react';
import { ThinkingStream } from './ThinkingStream';
import { cn } from '../../utils/cn';

export function ChatPanel() {
  const { messages, sendMessage, isStreaming, stopStreaming, pending, continueRun } = useChat();
  const { reloadOpenFiles, refreshFiles } = useFiles();
  const [input, setInput] = useState('');
  const { sandboxId } = useSandbox();
  const [undoing, setUndoing] = useState(false);
  const [undoStatus, setUndoStatus] = useState('');

  const onFilesUpdated = () => { refreshFiles(); reloadOpenFiles(); };
  async function undo() {
    if (undoing || isStreaming) return;
    setUndoing(true);
    setUndoStatus('');
    try {
      await axiosClient.post(`/api/sandbox/${sandboxId}/workspace/undo`);
      onFilesUpdated();
      setUndoStatus('Last AI change undone.');
    } catch (error) {
      const status = error.response?.status;
      setUndoStatus(status === 404 ? 'No AI change to undo.' : status === 409 ? 'The project is busy. Try again when the run has stopped.' : 'Undo could not finish.');
    } finally { setUndoing(false); }
  }
  const handleSend = () => {
    if (!input.trim() || isStreaming) return;
    sendMessage(input, onFilesUpdated);
    setInput('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-full bg-surface">
      <div className="h-12 border-b border-border-subtle flex items-center px-4 shrink-0">
        <div className="flex items-center gap-2 font-medium">
          <Sparkles size={16} className="text-primary" />
          Banao Assistant
        </div>
        <button onClick={undo} disabled={!sandboxId || isStreaming || undoing} className="ml-auto text-xs text-primary disabled:opacity-40">Undo last AI change</button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
        {!messages.length && !isStreaming && <div className="assistant-empty"><h2>What are we making?</h2><p>Describe the website you want to build, or ask for a change to this one.</p></div>}
        {messages.map((msg) => (
          <div key={msg.id} className={cn(
            "p-3 rounded-sm max-w-[90%] whitespace-pre-wrap break-words text-sm",
            msg.role === 'user' ? "bg-surface-raised border border-border-subtle self-end text-text-main" :
            msg.role === 'error' ? "bg-red-500/10 border border-red-500/20 text-red-700 self-start" :
            "bg-[#e9eaf3] border border-[#bfc3de] text-text-main self-start"
          )}>
            {msg.content}
          </div>
        ))}
        {isStreaming && <ThinkingStream />}
        {undoStatus && <p role="status">{undoStatus}</p>}
        {!isStreaming && pending && (
          <div role="status" className="text-sm">
            AI stopped before finishing
            <button onClick={() => continueRun(onFilesUpdated)} className="ml-3 text-primary">Continue</button>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-border-subtle shrink-0" >
        <div className="relative flex flex-col gap-2 bg-surface border border-border-subtle rounded-sm p-2 focus-within:border-primary transition-colors">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            aria-label="Message the assistant"
            placeholder="Describe your idea…"
            className="w-full bg-transparent text-text-main outline-none resize-none min-h-[80px]"
            disabled={isStreaming}
          />
          <div className="flex justify-between items-center gap-2">
            <span className="font-mono text-xs text-text-muted">Shift + Enter for a new line</span>
            {isStreaming ? (
              <button onClick={stopStreaming} className="p-1.5 bg-red-500/20 text-red-700 hover:bg-red-500/30 rounded flex items-center gap-1 px-3">
                <StopCircle size={16} /> Stop
              </button>
            ) : (
              <button onClick={handleSend} disabled={!input.trim()} className="p-1.5 bg-primary text-white hover:bg-primary-hover border border-primary rounded disabled:opacity-50 flex items-center gap-1 px-3">
                <Send size={16} /> Send
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
