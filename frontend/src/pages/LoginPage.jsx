import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import GoogleButton from '../components/GoogleButton';
import Navbar from '../components/Navbar';
import AssemblyStudy from '../components/AssemblyStudy';

export default function LoginPage() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  if (!isLoading && isAuthenticated) return <Navigate replace to={location.state?.from?.pathname || '/projects'} />;
  return <><Navbar page="login" />
    <main className="page-width entry-spread">
      <section className="entry-copy">
        <p className="kicker"><span className="ink-line" /> STUDIO ACCESS</p>
        <h1 className="display-title">Welcome<br /><em>back.</em></h1>
        <p className="standfirst">Sign in to start a project or pick up where you left off.</p>
        <GoogleButton />
      </section>
      <figure className="entry-print"><AssemblyStudy /></figure>
    </main>
  </>;
}
