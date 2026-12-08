import { useState } from 'react';
import { ArrowRight, ChevronDown, Code2, Menu, Network, Search, ShieldCheck, X } from 'lucide-react';
import Logo from '../components/Logo';
import './Landing.css';

const menus = {
  Platform: [
    ['Graph Visualizer', '/canvas'],
    ['Master Entity Registry', '/registry'],
    ['Deep Analytics', '/analytics'],
  ],
  Solutions: [
    ['Financial Crime', '/canvas'],
    ['Procurement Fraud', '/canvas'],
    ['Internal Audit Compliance', '/analytics'],
  ],
  Resources: [
    ['Entity Resolution', '/registry'],
    ['Multi-Hop Graph Analytics', '/analytics'],
  ],
};

const benefits = [
  { icon: Network, title: 'Connect Silos', description: 'Unify disparate data sources — transactions, entities, and events — into a single graph.' },
  { icon: Search, title: 'Surface Hidden Loops', description: 'Detect complex patterns, collusion rings, and anomalous behaviour.' },
  { icon: ShieldCheck, title: 'Empower Investigators', description: 'Go from data to decisions with explainable, actionable insights.' },
];

const useCases = [
  { title: 'Financial Crime', description: 'Uncover fraud, money laundering and illicit networks.', path: '/canvas' },
  { title: 'Procurement Fraud', description: 'Detect supplier collusion and inflate contracts.', path: '/canvas' },
  { title: 'Internal Audit Compliance', description: 'Ensure transparency and meet regulatory standards.', path: '/analytics' },
];

function Navigation({ onNavigate }) {
  const [activeMenu, setActiveMenu] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const goTo = (path) => {
    setActiveMenu(null);
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header className="landing-nav">
      <a className="landing-brand" href="#top" aria-label="Ravel home"><Logo /></a>
      <button className="mobile-menu-toggle" aria-label={mobileOpen ? 'Close menu' : 'Open menu'} aria-expanded={mobileOpen} onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X size={22} /> : <Menu size={22} />}</button>
      <div className={`landing-nav-content ${mobileOpen ? 'is-open' : ''}`}>
        <nav className="landing-nav-links" aria-label="Main navigation">
          {Object.entries(menus).map(([name, links]) => (
            <div className="nav-menu" key={name}>
              <button className="nav-link" aria-expanded={activeMenu === name} onClick={() => setActiveMenu(activeMenu === name ? null : name)}>{name} <ChevronDown size={12} /></button>
              {activeMenu === name && <div className="nav-dropdown">{links.map(([label, path]) => <button key={label} onClick={() => goTo(path)}>{label}</button>)}</div>}
            </div>
          ))}
          <a className="nav-link" href="#contact" onClick={() => setMobileOpen(false)}>Contact</a>
        </nav>
        <div className="nav-actions">
          <button className="nav-link" onClick={() => goTo('/login')}>Sign In</button>
          <button className="button button-small" onClick={() => goTo('/signup')}>Get Started <ArrowRight size={13} /></button>
        </div>
      </div>
    </header>
  );
}

function Eyebrow({ children }) {
  return <div className="eyebrow">{children}<span /></div>;
}

function GraphPreview() {
  return (
    <div className="graph-preview" aria-label="Illustration of a connected financial investigation graph">
      <div className="graph-preview-art"><div className="graph-tooltip"><strong>High Risk Entity</strong><span>3 related entities<br />2 transactions</span></div></div>
      <div className="graph-stats">
        <div><strong>14ms</strong><span>Query Time</span></div>
        <div><strong>3-Hop</strong><span>Path Depth</span></div>
        <div><strong>100+</strong><span>Nodes</span></div>
      </div>
    </div>
  );
}

export default function Landing({ onNavigate }) {
  return (
    <div className="landing-page" id="top">
      <Navigation onNavigate={onNavigate} />
      <main>
        <section className="hero-wrapper">
          <div className="page-width hero-inner">
            <div className="hero-content">
              <Eyebrow>FORENSIC FINANCIAL INTELLIGENCE</Eyebrow>
              <h1>See the Hidden<br />Architecture of<br /><span>Financial Risk</span></h1>
              <p>Turn disconnected ledgers into connected intelligence. Investigate, analyse, and act with unmatched clarity.</p>
              <div className="hero-buttons">
                <button className="button" onClick={() => onNavigate('/canvas')}>Launch Workspace <ArrowRight size={16} /></button>
                <a className="button button-outline" href="#platform">Explore Platform</a>
              </div>
            </div>
          </div>
        </section>

        <section className="benefits-section" aria-label="Platform benefits">
          <div className="page-width benefits-grid">
            {benefits.map(({ icon: Icon, title, description }) => <div className="benefit" key={title}><Icon size={32} strokeWidth={1.5} /><h2>{title}</h2><p>{description}</p></div>)}
          </div>
        </section>

        <section className="platform-section page-width" id="platform">
          <div className="platform-copy">
            <Eyebrow>GRAPH-DRIVEN INVESTIGATION</Eyebrow>
            <h2>From Raw Relational<br />Tables to Instant<br /><span>Multi-Hop Clarity</span></h2>
            <p>Explore connected networks, uncover hidden relationships, and follow the trail across multiple hops — in milliseconds.</p>
            <button className="text-link" onClick={() => onNavigate('/analytics')}>Discover the Platform <ArrowRight size={16} /></button>
          </div>
          <GraphPreview />
        </section>

        <section className="use-cases-section page-width" id="solutions">
          <Eyebrow>USE CASES</Eyebrow>
          <h2>Built for Real-World Financial Investigations</h2>
          <div className="use-cases-grid">
            {useCases.map((item, index) => <button className={`use-case-card use-case-${index + 1}`} key={item.title} onClick={() => onNavigate(item.path)}><span className="use-case-title">{item.title}</span><span className="use-case-description">{item.description}</span><span className="use-case-arrow"><ArrowRight size={17} /></span></button>)}
          </div>
        </section>

        <section className="cta-section page-width" id="contact">
          <div className="cta-copy"><h2>Ready to Uncover What Lies Beneath?</h2><p>Start your investigation journey with Ravel today.</p></div>
          <button className="button" onClick={() => onNavigate('/signup')}>Get Started <ArrowRight size={15} /></button>
        </section>
      </main>
      <footer className="landing-footer">
        <div className="page-width footer-main">
          <a href="#top" className="landing-brand" aria-label="Ravel home"><Logo /></a>
          <nav className="footer-links" aria-label="Footer navigation"><a href="#platform">Platform</a><a href="#solutions">Solutions</a><button onClick={() => onNavigate('/analytics')}>Resources</button><a href="#contact">Contact</a></nav>
          <div className="footer-social" aria-label="Social platforms"><span aria-label="LinkedIn">in</span><Code2 size={18} aria-label="GitHub" /><X size={18} aria-label="X" /></div>
        </div>
        <div className="footer-bottom"><div className="page-width footer-bottom-inner"><span>© 2026 Ravel. All rights reserved.</span><div><span>Privacy Policy</span><span>Terms of Service</span></div></div></div>
      </footer>
    </div>
  );
}
