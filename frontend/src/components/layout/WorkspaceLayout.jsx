import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Download, Terminal } from 'lucide-react';
import { useTerminal } from '../../hooks/useTerminal';
import { useSandbox } from '../../hooks/useSandbox';
import { useResizable } from '../../hooks/useResizable';
import BanaoLogo from '../BanaoLogo';

export function WorkspaceLayout({ chatPanel, fileExplorer, renderMainArea, terminalPanel }) {
  const { isTerminalOpen, toggleTerminal, setIsTerminalOpen } = useTerminal();
  const { sandboxId } = useSandbox();
  const [panel, setPanel] = useState('Workbench');
  const explorerSize = useResizable(220, 160, 420);
  const chatSize = useResizable(345, 260, 650);
  const terminalSize = useResizable(220, 100, 600);
  const assistantPane = useRef(null);
  const workPane = useRef(null);

  function toggleWorkbenchTerminal() {
    const visible = workPane.current.getClientRects().length > 0;
    setPanel('Workbench');
    if (visible) toggleTerminal();
    else setIsTerminalOpen(true);
  }

  function openAssistant() {
    setPanel('Assistant');
    requestAnimationFrame(() => assistantPane.current?.querySelector('textarea')?.focus());
  }

  return <main className="workbench">
    <header className="workbench-bar">
      <div><BanaoLogo size="sm" /><Link className="text-link" to="/projects"><ArrowLeft size={15} /> Projects</Link></div>
      <div>{sandboxId && <a className="work-tool" href={'/api/sandbox/' + encodeURIComponent(sandboxId) + '/workspace/download.zip'} download><Download size={15} /> <span>Download ZIP</span></a>}
        <button className="work-tool" aria-pressed={isTerminalOpen} aria-controls="terminal-output" onClick={toggleWorkbenchTerminal}><Terminal size={15} /> Terminal</button></div>
    </header>
    <nav className="mobile-panels" aria-label="Workspace panels">{['Files', 'Workbench', 'Assistant'].map(name =>
      <button key={name} aria-pressed={name === panel} onClick={() => setPanel(name)}>{name}</button>)}</nav>
    <div className="workspace-body">
      <aside className="work-side" data-visible={panel === 'Files'} style={{ '--pane-width': explorerSize.size + 'px' }}>{fileExplorer}</aside>
      <div className="resize-side" onMouseDown={e => explorerSize.startResizing(e, 'horizontal')} title="Resize files" />
      <section ref={workPane} className="work-main" data-visible={panel === 'Workbench'}>
        <div className="main-view">{renderMainArea(openAssistant)}</div>
        {isTerminalOpen && <div className="resize-terminal" onMouseDown={e => terminalSize.startResizing(e, 'vertical-reverse')} title="Resize terminal" />}
        <div className="work-terminal" style={{ height: isTerminalOpen ? terminalSize.size : 40 }}>{terminalPanel}</div>
      </section>
      <div className="resize-side" onMouseDown={e => chatSize.startResizing(e, 'horizontal-reverse')} title="Resize assistant" />
      <aside ref={assistantPane} className="work-side" data-visible={panel === 'Assistant'} style={{ '--pane-width': chatSize.size + 'px' }}>{chatPanel}</aside>
    </div>
  </main>;
}
