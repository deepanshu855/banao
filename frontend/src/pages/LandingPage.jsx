import { ArrowDown, ArrowUpRight, Box, CodeXml, Monitor, Terminal } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import BanaoLogo from '../components/BanaoLogo';

const features = [
  [<Terminal size={19} strokeWidth={1.6} />, 'Prompt to website'], [<CodeXml size={19} strokeWidth={1.6} />, 'React source code'],
  [<Monitor size={19} strokeWidth={1.6} />, 'Live preview'], [<Box size={19} strokeWidth={1.6} />, 'Isolated sandbox'],
];
const steps = [
  ['Describe it', 'Describe who your website is for, the pages it needs, and how it should look.'],
  ['Shape it', 'Watch the live preview, explore the files, and ask for changes as you go.'],
  ['Take it with you', 'Download your project as a ZIP and keep working with the source code.'],
];

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const destination = isAuthenticated ? '/projects' : '/login';
  return <>
    <Navbar />
    <main>
      <section id="studio" className="page-width studio-cover">
        <div className="cover-copy">
          <p className="kicker"><span className="ink-line" /> THE AI WEBSITE BUILDER</p>
          <h1 className="cover-title">Think it.<br /><em>Build it.</em></h1>
          <p className="standfirst">Turn a simple prompt into a website. Preview each page and refine the design as you go.</p>
          <div className="action-row"><Link className="button" to={destination}>Start building <ArrowUpRight size={19} /></Link>
            <a className="text-link" href="#process">How it works <ArrowDown size={15} /></a>
          </div>
        </div>
        <figure className="cover-figure">
          <div className="print-frame"><img src="/assembly-study.jpg" alt="An engraved hand balances a cobalt wireframe cube against a vermilion sun." width="1402" height="1122" fetchPriority="high" /></div>
          <figcaption><span>FIG. A <i>/</i> FORM STUDY</span><span className="ink-swatches" aria-hidden="true"><b /><b /><b /><b /></span></figcaption>
        </figure>
      </section>
      <div className="feature-band"><div className="page-width feature-list">
        {features.map(([icon, label]) => <div key={label}>{icon}<span>{label}</span></div>)}
      </div></div>
      <section id="process" className="page-width process">
        <p className="kicker"><span className="ink-line" /> THE PROCESS</p>
        <h2 className="section-title">From prompt to <em>project.</em></h2>
        <ol className="process-list">{steps.map(([title, description], i) => <li key={title}>
          <span className="step-index">0{i + 1}</span><div><h3>{title}</h3><p>{description}</p></div>
        </li>)}</ol>
      </section>
    </main>
    <footer className="page-width colophon"><BanaoLogo size="sm" /><Link className="text-link" to={destination}>Open studio <ArrowUpRight size={16} /></Link></footer>
  </>;
}
