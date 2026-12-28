import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, FolderOpen, Loader2, Plus, Search, Trash2, X } from 'lucide-react';
import { useSandbox } from '../hooks/useSandbox';
import { createProject, deleteProject, getProjects } from '../services/sandboxService';
import Navbar from '../components/Navbar';

export default function ProjectsPage() {
  const { start, isStarting, error: sandboxError } = useSandbox();
  const navigate = useNavigate();
  const dialog = useRef(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [title, setTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  async function loadProjects() {
    setLoading(true);
    setError('');
    try { const data = await getProjects(); setProjects(data.projects || []); }
    catch { setError('Projects could not be loaded.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { loadProjects(); }, []);

  function showCreate() {
    setTitle('');
    setCreateError('');
    dialog.current.showModal();
  }
  async function create(event) {
    event.preventDefault();
    if (!title.trim() || creating) return;
    setCreating(true);
    setCreateError('');
    try {
      const { project } = await createProject(title.trim());
      setProjects(prev => [project, ...prev]);
      setQuery('');
      dialog.current.close();
    } catch (err) { setCreateError(err.response?.data?.message || 'Could not create the project. Try again.'); }
    finally { setCreating(false); }
  }
  async function open(id) {
    setError('');
    try { const data = await start(id); if (data?.sandboxId) navigate(`/workspace/${data.sandboxId}`); }
    catch (err) { setError(err.response?.data?.message || 'Could not open the workspace. Try again.'); }
  }
  async function remove(id) {
    setError('');
    setProjects(prev => prev.map(p => p._id === id ? { ...p, deletePending: true } : p));
    try {
      if (!id.startsWith('proj_')) await deleteProject(id);
      setProjects(prev => prev.filter(p => p._id !== id));
    } catch {
      setProjects(prev => prev.map(p => p._id === id ? { ...p, deletePending: false } : p));
      setError('Project deletion could not be confirmed. Please retry.');
    }
  }
  const filtered = projects.filter(p => p.title.toLowerCase().includes(query.trim().toLowerCase()));
  return <><Navbar page="projects" />
    <main className="page-width project-page">
      <div className="project-heading"><div><p className="kicker"><span className="ink-line" /> YOUR STUDIO</p>
        <h1 className="section-title">Project <em>index.</em></h1></div>
        <button onClick={showCreate} className="button"><Plus size={17} /> New project</button>
      </div>
      <div className="index-tools"><span className="mono">ALL PROJECTS ({projects.length})</span>
        <label className="search-field"><Search size={16} /><input type="search" aria-label="Search projects" placeholder="Search projects" value={query} onChange={e => setQuery(e.target.value)} /></label>
      </div>
      {(error || sandboxError) && <div className="notice" role="alert">{error || sandboxError} <button onClick={loadProjects}>Reload projects</button></div>}
      {loading ? <div className="empty-state status" role="status"><Loader2 size={18} className="animate-spin" /> Loading projects…</div> :
        filtered.length ? <ul className="project-list">{filtered.map(p => <li key={p._id}>
          <button className="project-open" onClick={() => open(p._id)} disabled={p.deletePending || p.deleting || isStarting}>
            <span className="project-glyph"><FolderOpen size={24} /></span>
            <span className="project-name">{p.title}<small>{p.deletePending ? 'Deleting…' : p.deleting ? 'Deletion pending' : (p.tags || ['React', 'Vite', 'Tailwind']).join(' / ')}</small></span>
            <span className="project-date">{p.createdAt && new Date(p.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
            <ArrowUpRight size={20} />
          </button>
          <button className="icon-btn" aria-label={`Delete ${p.title}`} disabled={p.deletePending || isStarting} onClick={() => remove(p._id)}><Trash2 size={16} /></button>
        </li>)}</ul> : !error && <div className="empty-state"><FolderOpen size={36} strokeWidth={1} />
          <h2>{query ? 'No matching projects.' : 'Your first project starts here.'}</h2>
          <button className="text-link" onClick={query ? () => setQuery('') : showCreate}>{query ? 'Clear search' : 'Create a project'} <ArrowUpRight size={16} /></button>
        </div>}
      {isStarting && <div className="opening-overlay"><div className="status" role="status"><Loader2 className="animate-spin" /> Opening workspace…</div></div>}
    </main>
    <dialog ref={dialog} aria-labelledby="create-title" onCancel={e => { if (creating) e.preventDefault(); }}>
      <form onSubmit={create}><div className="dialog-heading"><h2 id="create-title">New <em>project.</em></h2>
        <button className="icon-btn" type="button" disabled={creating} onClick={() => dialog.current.close()} aria-label="Close"><X size={19} /></button></div>
        <label htmlFor="project-title">Project name</label>
        <input id="project-title" className="name-input" value={title} onChange={e => setTitle(e.target.value)} autoFocus required placeholder="Name your project" />
        {createError && <p className="notice" role="alert">{createError}</p>}
        <button className="button" disabled={creating || !title.trim()}>{creating ? 'Creating…' : 'Create project'} <ArrowUpRight size={17} /></button>
      </form>
    </dialog>
  </>;
}
