import { Link } from 'react-router-dom';
import { SITE } from '../site.js';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <p className="footer-brand">
            <span className="brand-mark brand-mark-light" aria-hidden="true">H</span> {SITE.name}
          </p>
          <p className="footer-text">Calm stays and simple booking along the Mumbai shoreline. Fourteen hotels, one booking system.</p>
        </div>
        <nav aria-label="Explore">
          <h2 className="footer-heading">Explore</h2>
          <ul className="footer-links">
            <li><Link to="/">Home</Link></li>
            <li><Link to={{ pathname: '/', hash: '#rooms' }}>Rooms and suites</Link></li>
            <li><Link to="/about">About us</Link></li>
          </ul>
        </nav>
        <div>
          <h2 className="footer-heading">Contact</h2>
          <ul className="footer-links">
            <li>{SITE.address}</li>
            <li><a href={`mailto:${SITE.email}`}>{SITE.email}</a></li>
            <li>{SITE.phone}</li>
          </ul>
        </div>
      </div>
      <div className="container footer-base">
        <p>&copy; {new Date().getFullYear()} {SITE.name}. A demonstration project, not a real hotel.</p>
        <p className="footer-legal">
          <Link to="/privacy">Privacy policy</Link>
          <Link to="/terms">Terms of stay</Link>
        </p>
      </div>
    </footer>
  );
}