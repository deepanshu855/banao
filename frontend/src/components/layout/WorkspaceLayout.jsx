import React from 'react';
import { Link } from 'react-router-dom';
import { useTerminal } from '../../hooks/useTerminal';
import { useSandbox } from '../../hooks/useSandbox';
import { useResizable } from '../../hooks/useResizable';
import { ArrowLeft, Terminal, Sparkles, FolderTree } from 'lucide-react';

export function WorkspaceLayout({ chatPanel, fileExplorer, mainArea, terminalPanel }) {
  const { isTerminalOpen, toggleTerminal } = useTerminal();
  const { sandboxId } = useSandbox();
  const explorerSize = useResizable(260, 160, 420);
  const chatSize = useResizable(380, 260, 650);
  const terminalSize = useResizable(220, 100, 600);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#08080d] overflow-hidden text-sm text-[#e3e1e9]">
      {/* Top Workspace Header Bar */}
      <header className="h-11 px-4 bg-[#0d0d14] border-b border-[#1f1f2e] flex items-center justify-between shrink-0 select-none">
        <div className="flex items-center gap-4">
          <Link
            to="/projects"
            className="flex items-center gap-1.5 text-xs text-[#6b7280] hover:text-white px-2.5 py-1 rounded-lg hover:bg-[#111119] border border-transparent hover:border-[#1f1f2e] transition-all"
            title="Return to Projects Dashboard"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="font-medium">Projects</span>
          </Link>

          <div className="h-4 w-[1px] bg-[#1f1f2e]" />

          {/* Devanagari brand */}
          <Link
            to="/"
            style={{
              fontFamily: "'Noto Sans Devanagari', sans-serif",
              fontWeight: 700,
              fontSize: '0.9rem',
              letterSpacing: '-0.02em',
              color: '#b8b8c4',
              textDecoration: 'none',
            }}
          >
            बनाओ
          </Link>
        </div>

        {/* Center Environment Pill */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-0.5 rounded-full bg-[#111119] border border-[#1f1f2e] text-xs font-mono text-[#6b7280]">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Container Sandbox Active</span>
        </div>

        {/* Right Header Controls */}
        <div className="flex items-center gap-2">
          {sandboxId && <a href={'/api/sandbox/' + encodeURIComponent(sandboxId) + '/workspace/download.zip'}
            download className="text-xs text-[#22d3ee]">Download ZIP</a>}
          <button
            onClick={toggleTerminal}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono transition-all border ${
              isTerminalOpen
                ? 'bg-[#22d3ee]/20 border-[#22d3ee]/40 text-white'
                : 'bg-[#111119] border-[#1f1f2e] text-[#6b7280] hover:text-white hover:border-[#2a2a3e]'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Terminal</span>
          </button>
        </div>
      </header>

      {/* 3-Column Workspace Grid: Files (Left) | Preview/Code/Terminal (Center) | AI Chat (Right) */}
      <div className="flex-1 flex overflow-hidden">
        {/* 1. File Explorer (Left) */}
        <div
          style={{ width: explorerSize.size }}
          className="flex-shrink-0 border-r border-[#1f1f2e] bg-[#0d0d14] flex flex-col overflow-hidden"
        >
          {fileExplorer}
        </div>

        {/* Left Resizer (Files <-> Main Area) */}
        <div
          className="w-1 cursor-col-resize hover:bg-[#22d3ee]/40 active:bg-[#22d3ee] transition-colors flex-shrink-0 bg-transparent hover:w-1"
          onMouseDown={(e) => explorerSize.startResizing(e, 'horizontal')}
          title="Drag to resize file explorer"
        />

        {/* 2. Main Area: Preview / Code / Terminal (Center) */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#08080d] overflow-hidden">
          <div className="flex-1 overflow-hidden">
            {mainArea}
          </div>

          {/* Bottom Terminal Panel */}
          {isTerminalOpen && (
            <div
              className="h-1 cursor-row-resize hover:bg-[#22d3ee]/40 active:bg-[#22d3ee] transition-colors flex-shrink-0"
              onMouseDown={(e) => terminalSize.startResizing(e, 'vertical-reverse')}
              title="Drag to resize terminal"
            />
          )}
          <div
            style={{ height: isTerminalOpen ? terminalSize.size : 40 }}
            className="flex-shrink-0 border-t border-[#1f1f2e] bg-[#0d0d14] flex flex-col transition-all duration-200 overflow-hidden"
          >
            {terminalPanel}
          </div>
        </div>

        {/* Right Resizer (Main Area <-> AI Chat) */}
        <div
          className="w-1 cursor-col-resize hover:bg-[#22d3ee]/40 active:bg-[#22d3ee] transition-colors flex-shrink-0 bg-transparent hover:w-1"
          onMouseDown={(e) => chatSize.startResizing(e, 'horizontal-reverse')}
          title="Drag to resize AI chat"
        />

        {/* 3. AI Chat Panel (Right) */}
        <div
          style={{ width: chatSize.size }}
          className="flex-shrink-0 border-l border-[#1f1f2e] bg-[#0d0d14] flex flex-col overflow-hidden"
        >
          {chatPanel}
        </div>
      </div>
    </div>
  );
}

