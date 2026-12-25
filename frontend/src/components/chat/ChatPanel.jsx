import React, { useState } from 'react';
import { useChat } from '../../hooks/useChat';
import { useSandbox } from '../../hooks/useSandbox';
import axiosClient from '../../services/axiosClient';
import { useFiles } from '../../hooks/useFiles';
import { Sparkles, StopCircle, Paperclip, Send } from 'lucide-react';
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
    <div className="flex flex-col h-full" style={{ background: '#0d0d14' }}>
      <div className="h-12 border-b border-[#1f1f2e] flex items-center px-4 shrink-0">
        <div className="flex items-center gap-2 font-medium">
          <Sparkles size={16} style={{ color: '#22d3ee' }} />
          Banao Assistant
        </div>
        <button onClick={undo} disabled={!sandboxId || isStreaming || undoing} className="ml-auto text-xs text-[#22d3ee] disabled:opacity-40">Undo last AI change</button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
        {messages.map((msg) => (
          <div key={msg.id} className={cn(
            "p-3 rounded-lg max-w-[90%] whitespace-pre-wrap break-words text-sm",
            msg.role === 'user' ? "bg-[#111119] border border-[#1f1f2e] self-end text-[#f2f2f8]" :
            msg.role === 'error' ? "bg-red-500/10 border border-red-500/20 text-red-400 self-start" :
            "bg-[#0a1a1f] border border-[#1a3040] text-[#f2f2f8] self-start"
          )}>
            {msg.content}
          </div>
        ))}
        {isStreaming && <ThinkingStream />}
        {undoStatus && <p role="status">{undoStatus}</p>}
        {!isStreaming && pending && (
          <div role="status" className="text-sm">
            AI stopped before finishing
            <button onClick={() => continueRun(onFilesUpdated)} className="ml-3 text-[#22d3ee]">Continue</button>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-[#1f1f2e] shrink-0" style={{ background: '#111119' }}>
        <div className="relative flex flex-col gap-2 bg-[#0d0d14] border border-[#1f1f2e] rounded-lg p-2 focus-within:border-[rgba(34,211,238,0.4)] transition-colors">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe changes or ask anything..."
            className="w-full bg-transparent text-text-main outline-none resize-none min-h-[80px]"
            disabled={isStreaming}
          />
          <div className="flex justify-between items-center">
            <div className="flex gap-2">
              <button className="p-1.5 text-text-muted hover:text-text-main rounded"><Paperclip size={16} /></button>
            </div>
            {isStreaming ? (
              <button onClick={stopStreaming} className="p-1.5 bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded flex items-center gap-1 px-3">
                <StopCircle size={16} /> Stop
              </button>
            ) : (
              <button onClick={handleSend} disabled={!input.trim()} className="p-1.5 bg-[#22d3ee]/20 text-[#22d3ee] hover:bg-[#22d3ee]/30 border border-[#22d3ee]/20 rounded disabled:opacity-50 flex items-center gap-1 px-3">
                <Send size={16} /> Send
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
