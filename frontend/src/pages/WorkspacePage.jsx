import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSandbox } from '../hooks/useSandbox';
import { useFiles } from '../hooks/useFiles';
import { WorkspaceLayout } from '../components/layout/WorkspaceLayout';
import { ChatPanel } from '../components/chat/ChatPanel';
import { FileExplorer } from '../components/explorer/FileExplorer';
import { PreviewCodeTabs } from '../components/layout/PreviewCodeTabs';
import { TerminalPanel } from '../components/terminal/TerminalPanel';

export default function WorkspacePage() {
  const { sandboxId: urlSandboxId } = useParams();
  const { sandboxId, setSandboxId } = useSandbox();
  const { refreshFiles } = useFiles();
  const navigate = useNavigate();

  // true once the pod has responded to at least one successful /list-files
  const [podReady, setPodReady] = useState(false);
  // true only if we can confirm the sandbox is permanently gone (e.g. no sandboxId at all)
  const [stale, setStale] = useState(false);

  // Sync sandboxId from URL param into context
  useEffect(() => {
    if (urlSandboxId && urlSandboxId !== sandboxId) {
      setSandboxId(urlSandboxId);
    } else if (!urlSandboxId && !sandboxId) {
      navigate('/');
    }
  }, [urlSandboxId, sandboxId, setSandboxId, navigate]);

  // Poll /list-files every 1 s until the pod responds successfully
  useEffect(() => {
    if (!sandboxId || podReady) return;

    const controller = new AbortController();
    let retry;

    const poll = async () => {
      const success = await refreshFiles({ signal: controller.signal, timeout: 5000 });
      if (controller.signal.aborted) return;
      if (success) setPodReady(true);
      else retry = setTimeout(poll, 1000);
    };

    poll();

    return () => {
      controller.abort();
      clearTimeout(retry);
    };
  }, [sandboxId, podReady, refreshFiles]);

  if (stale) {
    return (
      <div className="h-screen bg-surface flex flex-col items-center justify-center gap-4" style={{ color: '#625e54' }}>
        <p style={{ fontSize: '1.125rem', fontWeight: 600, color: '#201f1b' }}>Sandbox not found or expired</p>
        <button
          onClick={() => { setStale(false); navigate('/projects'); }}
          className="button"
          style={{ padding: '10px 20px' }}
        >
          Return to Projects
        </button>
      </div>
    );
  }

  if (!sandboxId) {
    return (
      <div className="h-screen bg-surface flex items-center justify-center" style={{ color: '#625e54', fontSize: '0.875rem' }}>
        Loading workspace…
      </div>
    );
  }

  return (
    <WorkspaceLayout
      chatPanel={<ChatPanel />}
      fileExplorer={<FileExplorer podReady={podReady} />}
      renderMainArea={openAssistant => <PreviewCodeTabs podReady={podReady} onOpenAssistant={openAssistant} />}
      terminalPanel={<TerminalPanel />}
    />
  );
}
