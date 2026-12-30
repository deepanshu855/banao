import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSandbox } from '../../hooks/useSandbox';
import { useChat } from '../../hooks/useChat';
import { useFiles } from '../../hooks/useFiles';
import { getPreviewUrl } from '../../utils/urlBuilders';
import { RefreshCw, Monitor, Tablet, Smartphone, ExternalLink, Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

/**
 * PreviewFrame
 *
 * podReady (bool) — passed from WorkspacePage via PreviewCodeTabs
 *   false → pod container is still being initialized
 *   true  → pod agent responded, dev server is coming up
 */
export function PreviewFrame({ podReady = false, onOpenAssistant }) {
  const { sandboxId } = useSandbox();
  return sandboxId ? <SandboxPreview key={sandboxId} previewUrl={getPreviewUrl(sandboxId)} podReady={podReady} onOpenAssistant={onOpenAssistant} /> : null;
}

function SandboxPreview({ previewUrl, podReady, onOpenAssistant }) {
  const { originalRequest, sendMessage, isStreaming } = useChat();
  const { refreshFiles, reloadOpenFiles } = useFiles();
  const iframe = useRef(null);
  const [report, setReport] = useState({ status: 'idle' });
  const [device, setDevice] = useState('desktop');
  const [iframeKey, setIframeKey] = useState(0);
  const [serverReady, setServerReady] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [showRetryOption, setShowRetryOption] = useState(false);

  const getWidth = () => {
    switch (device) {
      case 'mobile': return '375px';
      case 'tablet': return '768px';
      default: return '100%';
    }
  };

  const previewOrigin = new URL(previewUrl).origin;
  useEffect(() => {
    function receive(event) {
      if (!iframe.current || event.source !== iframe.current.contentWindow || event.origin !== previewOrigin) return;
      const data = event.data;
      if (data?.channel !== 'banao.preview') return;
      if (data.kind === 'open-assistant') {
        onOpenAssistant();
      } else if (data.kind === 'ready') {
        setReport(prev => prev.status === 'checking' ? { status: 'resolved' } : prev);
      } else if (['build', 'runtime'].includes(data.kind) && typeof data.text === 'string' && data.text.length > 0 && data.text.length <= 384) {
        const diagnostic = { kind: data.kind, text: data.text };
        setReport(prev => prev.status === 'fixing' ? prev : { status: 'error', diagnostic });
      }
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [previewOrigin, onOpenAssistant]);

  useEffect(() => {
    if (report.status !== 'checking') return;
    const timer = setTimeout(() => setReport(prev => ({ ...prev, status: 'unknown' })), 15000);
    return () => clearTimeout(timer);
  }, [report.status]);

  // Probe Vite independently of the file tree. A HEAD avoids downloading HTML twice.
  useEffect(() => {
    if (!previewUrl || serverReady) return;

    const controller = new AbortController();
    let retry;
    let networkFailures = 0;

    const checkServer = async () => {
      try {
        const res = await fetch(previewUrl, {
          method: 'HEAD',
          cache: 'no-store',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]),
        });
        if (controller.signal.aborted) return;
        networkFailures = 0;
        if (res.ok || res.status === 500) {
          setServerReady(true);
          return;
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        // An iframe can still navigate when the browser blocks a cross-origin fetch.
        if (podReady && err.name === 'TypeError' && ++networkFailures >= 6) {
          setServerReady(true);
          return;
        }
      }
      retry = setTimeout(checkServer, 1000);
    };

    checkServer();

    // Show manual retry button if taking longer than 8 seconds
    const slowTimer = setTimeout(() => {
      setShowRetryOption(true);
    }, 8000);

    return () => {
      controller.abort();
      clearTimeout(retry);
      clearTimeout(slowTimer);
    };
  }, [podReady, previewUrl, serverReady]);

  const handleRefresh = useCallback(() => {
    setIframeLoaded(false);
    setServerReady(false);
    setShowRetryOption(false);
    setIframeKey((k) => k + 1);
  }, []);

  async function fix() {
    if (!originalRequest || isStreaming || !report.diagnostic) return;
    setReport({ ...report, status: 'fixing' });
    const completed = await sendMessage(originalRequest, () => {
      refreshFiles();
      reloadOpenFiles();
    }, report.diagnostic);
    if (completed) {
      handleRefresh();
      setReport({ ...report, status: 'checking' });
    } else {
      setReport({ ...report, status: 'unknown' });
    }
  }

  const handleIframeLoad = event => {
    setIframeLoaded(true);
    event.currentTarget.contentWindow.postMessage({ channel: 'banao.preview.connect' }, previewOrigin);
  };

  const isFullyLoaded = serverReady && iframeLoaded;
  const busy = ['fixing', 'checking'].includes(report.status);
  const banner = {
    error: report.diagnostic?.kind === 'build' ? 'Preview build failed.' : 'Preview hit a runtime error.',
    fixing: 'AI is fixing the preview…',
    checking: 'Checking the updated preview…',
    resolved: 'Preview started without an error.',
    unknown: 'Couldn’t verify the fix.',
  }[report.status];

  return (
    <div className="flex flex-col h-full bg-[#e4e1d6]">
      {/* Toolbar */}
      <div className="h-12 border-b border-[#c2bfb3] flex items-center justify-between px-4 bg-[#f7f5ed] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="block min-w-0 bg-[#eeece2] border border-[#c2bfb3] rounded px-2.5 py-1 items-center gap-2 max-w-sm w-full font-mono text-xs text-[#625e54] truncate">
            {previewUrl || 'Initialising preview…'}
          </div>
          <button
            onClick={() => { setReport({ status: 'idle' }); handleRefresh(); }}
            disabled={!podReady || busy}
            className="p-1.5 hover:bg-[#e5e2d8] rounded text-[#625e54] hover:text-[#201f1b] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            title="Refresh preview"
          >
            <RefreshCw size={14} className={cn(!isFullyLoaded && podReady && 'animate-spin opacity-70')} />
          </button>
          <a
            href={previewUrl || '#'}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              'p-1.5 hover:bg-[#e5e2d8] rounded text-[#625e54] hover:text-[#201f1b] transition-colors',
              !podReady && 'pointer-events-none opacity-40',
            )}
            title="Open preview in new tab"
          >
            <ExternalLink size={14} />
          </a>
        </div>

        {/* Device switcher */}
        <div className="flex items-center shrink-0 gap-1 bg-[#eeeae0] border border-[#cbc8bc] rounded p-1">
          {[
            { id: 'desktop', icon: <Monitor size={14} /> },
            { id: 'tablet',  icon: <Tablet size={14} /> },
            { id: 'mobile',  icon: <Smartphone size={14} /> },
          ].map(({ id, icon }) => (
            <button
              key={id}
              aria-label={id + " preview"}
              aria-pressed={device === id}
              onClick={() => setDevice(id)}
              className={cn(
                'p-1 rounded transition-colors',
                device === id ? 'bg-[#fffdf5] text-[#3446bc]' : 'text-[#646056] hover:text-[#201f1b]'
              )}
            >
              {icon}
            </button>
          ))}
        </div>
      </div>

      {banner && (
        <div role="status" className="flex items-center gap-3 px-4 py-2 bg-[#eeece2] text-sm text-[#201f1b]">
          <span>{banner}</span>
          {report.diagnostic && (originalRequest ? (
            <button onClick={fix} disabled={busy || isStreaming} className="text-[#3446bc] disabled:opacity-40">Fix with AI</button>
          ) : <span className="text-[#625e54]">Original request unavailable in this session.</span>)}
        </div>
      )}

      {/* Preview area */}
      <div className="flex-1 overflow-auto bg-[#e4e1d6] flex justify-center p-4">
        <div
          className="bg-white overflow-hidden shadow-sm border border-[#c2bfb3] transition-all duration-300 relative"
          style={{ width: getWidth(), height: '100%' }}
        >
          {/* Loading overlay — opaque so proxy errors never bleed through */}
          {!isFullyLoaded && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#f7f5ed] gap-3 select-none">
              <Loader2 className="w-7 h-7 animate-spin text-[#3446bc] opacity-80" />
              <div className="text-center px-4">
                <p className="text-sm font-medium text-[#201f1b]">
                  {!podReady
                    ? 'Initialising sandbox…'
                    : !serverReady
                    ? 'Starting dev server…'
                    : 'Loading preview…'}
                </p>
                <p className="text-xs text-[#646056] mt-1">
                  {!podReady
                    ? 'Your React environment is being created'
                    : !serverReady
                    ? 'Vite is preparing your project'
                    : 'Connecting to your website'}
                </p>
                {showRetryOption && (
                  <button
                    onClick={handleRefresh}
                    className="mt-4 px-3 py-1.5 text-xs bg-[#eeeae0] hover:bg-[#e5e2d8] text-[#3446bc] border border-[#cbc8bc] rounded-md transition-colors inline-flex items-center gap-1.5"
                  >
                    <RefreshCw size={12} />
                    Retry connection
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Iframe — only mounted once server is confirmed ready to prevent proxy error flicker */}
          {serverReady && previewUrl && (
            <iframe
              ref={iframe}
              key={iframeKey}
              src={previewUrl}
              onLoad={handleIframeLoad}
              className="w-full h-full border-none bg-white"
              title="Preview"
            />
          )}
        </div>
      </div>
    </div>
  );
}
