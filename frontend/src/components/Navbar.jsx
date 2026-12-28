import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BanaoLogo from './BanaoLogo';

export default function Navbar({ page = 'studio' }) {
  const { user, isAuthenticated, logout } = useAuth();
  return <header className="masthead">
    <div className="page-width masthead-inner">
      <div className="brand-lockup"><BanaoLogo /><span className="brand-descriptor">AI BUILD<br />STUDIO</span></div>
      {page === 'studio' ? <nav aria-label="Main navigation">
        <div className="section-links"><a href="#studio">Studio</a><a href="#process">Process</a></div>
        <Link className="button button-small" to={isAuthenticated ? '/projects' : '/login'}>{isAuthenticated ? 'My projects' : 'Sign in'} <ArrowUpRight size={15} /></Link>
      </nav> : page === 'projects' ? <div className="account-tools">
        {user?.avatar && <img src={user.avatar} alt="" />}<span>{user?.name}</span>
        <button className="icon-btn" onClick={logout} aria-label="Sign out" title="Sign out"><LogOut size={18} /></button>
      </div> : <Link className="text-link" to="/"><ArrowLeft size={16} /> Back to studio</Link>}
    </div>
  </header>;
}
