import { Link } from 'react-router-dom';

export default function BanaoLogo({ size = 'md', to = '/', className = '' }) {
  const image = <img className={`wordmark wordmark-${size} ${className}`} src="/banao-logo.svg" alt="बनाओ · Banao" width="249" height="80" />;
  return to ? <Link className="brand-link" to={to} aria-label="Banao home">{image}</Link> : image;
}
