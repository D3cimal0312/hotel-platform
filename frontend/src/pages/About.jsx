import { api } from '../api.js';
import { SITE } from '../site.js';
import { useFetch } from '../useFetch.js';

const VALUES = [
  { title: 'Quiet by design', text: 'Warm materials, soft light and rooms that keep the city at a distance.' },
  { title: 'Clear prices', text: 'The nightly rate and your total are shown before you book. No surprises at the desk.' },
  { title: 'Close to the street', text: 'Fourteen hotels spread along the shoreline, each run by people who live nearby.' },
];

export function About() {
  const hotels = useFetch(() => api.get('/api/properties'), []);
  const rooms = useFetch(() => api.get('/api/rooms', { pageSize: 1 }), []);
  const stat = (value) => (value === undefined || value === null ? '-' : value);

  return (
    <>
      <section className="page-band">
        <div className="container">
          <p className="eyebrow">About {SITE.name}</p>
          <h1>Rooted in calm, built for easy stays</h1>
        </div>
      </section>

      <section className="container about-split">
        <div>
          <p className="lead">
            {SITE.name} is a small group of coastal hotels along the Mumbai shoreline. We think a hotel room
            should feel less like a stopover and more like a private, quiet place to rest.
          </p>
          <p>
            Every hotel in the group takes bookings through this one website. Guests search by hotel, dates and
            price, and the front desk at each hotel manages its own reservations from the staff area.
          </p>
          <p>
            Our team keeps the details simple: clear rates, honest photos and a booking you can change or cancel
            yourself while it is still confirmed.
          </p>
        </div>
        <figure className="about-figure">
          <div className="about-photo" role="img" aria-label="A bright, uncluttered hotel room with natural wood and linen" />
          <figcaption className="about-caption">Mornings start slowly here.</figcaption>
        </figure>
      </section>

      <section className="container">
        <ul className="stats">
          <li><span className="stat-value">{stat(hotels.data?.total)}</span><span className="stat-label">hotels</span></li>
          <li><span className="stat-value">{stat(rooms.data?.total)}</span><span className="stat-label">rooms</span></li>
          <li><span className="stat-value">4</span><span className="stat-label">room types</span></li>
        </ul>
      </section>

      <section className="container values">
        {VALUES.map((v) => (
          <div key={v.title} className="value">
            <h2>{v.title}</h2>
            <p className="muted">{v.text}</p>
          </div>
        ))}
      </section>

      <section className="container contact-block">
        <h2>Get in touch</h2>
        <p className="muted">Questions about a stay? Our concierge team is happy to help.</p>
        <p><a href={`mailto:${SITE.email}`}>{SITE.email}</a> &middot; {SITE.phone}</p>
        <p className="muted small">{SITE.address}</p>
      </section>
    </>
  );
}