import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Navbar from '../components/Navbar';

export default function NotFoundPage() {
  return <><Navbar page="missing" /><main className="page-width missing-page">
    <p className="kicker"><span className="ink-line" /> PAGE NOT FOUND</p>
    <h1 className="display-title">Page <em>404.</em></h1>
    <p className="standfirst">This page doesn’t have a place in the studio.</p>
    <Link className="button" to="/"><ArrowLeft size={18} /> Return home</Link>
  </main></>;
}
