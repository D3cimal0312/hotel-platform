import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { Banner } from '../components/Banner.jsx';
import { Field } from '../components/Field.jsx';
import { RoomImage } from '../components/RoomImage.jsx';
import { nightsBetween } from '../dates.js';
import { formatInr, plural } from '../format.js';
import { searchSchema, validate } from '../schemas.js';
import { SITE } from '../site.js';

const ROOM_TYPES = ['Standard', 'Superior', 'Deluxe', 'Suite'];
const FILTER_KEYS = ['propertyId', 'type', 'minCapacity', 'minRate', 'maxRate', 'checkIn', 'checkOut'];
const EXTRA_KEYS = ['type', 'minRate', 'maxRate'];
const PAGE_SIZE = 12;

function scrollToRooms() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById('rooms')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

export function Home() {
  // The search lives in the address bar, so results can be bookmarked, shared, and the Back button works.
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const filters = useMemo(() => Object.fromEntries(FILTER_KEYS.map((key) => [key, params.get(key) ?? ''])), [params]);
  const page = Math.max(1, Number(params.get('page')) || 1);
  const extraActive = EXTRA_KEYS.filter((key) => filters[key]).length;

  const [form, setForm] = useState(filters);
  const [formErrors, setFormErrors] = useState({});
  const [showMore, setShowMore] = useState(extraActive > 0);
  const [hotels, setHotels] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => { setForm(filters); }, [filters]);

  useEffect(() => {
    api.get('/api/properties').then((res) => setHotels(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (location.hash === '#rooms') scrollToRooms();
  }, [location.hash]);

  useEffect(() => {
    let cancelled = false; // ignore answers to a search the user has already replaced
    setLoading(true);
    setError('');
    api.get('/api/rooms', { ...filters, page, pageSize: PAGE_SIZE })
      .then((data) => { if (!cancelled) setResult(data); })
      .catch((err) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [filters, page]);

  const change = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  function onSubmit(e) {
    e.preventDefault();
    const { errors } = validate(searchSchema, form);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      if (EXTRA_KEYS.some((key) => errors[key])) setShowMore(true);
      return;
    }
    const next = new URLSearchParams();
    for (const key of FILTER_KEYS) if (form[key]) next.set(key, form[key]);
    setParams(next);
    scrollToRooms();
  }

  function reset() {
    setFormErrors({});
    setShowMore(false);
    setParams({});
  }

  function goToPage(target) {
    const next = new URLSearchParams(params);
    next.set('page', String(target));
    setParams(next);
    scrollToRooms();
  }

  const stayNights = filters.checkIn && filters.checkOut ? nightsBetween(filters.checkIn, filters.checkOut) : 0;
  const datesQuery = stayNights > 0 ? `?checkIn=${filters.checkIn}&checkOut=${filters.checkOut}` : '';
  const totalPages = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;
  const anyFilter = FILTER_KEYS.some((key) => filters[key]);

  return (
    <>
      <h1>Find your stay in Mumbai</h1>

      <form className="search" onSubmit={onSubmit} noValidate>
        <Field label="Hotel" name="propertyId" as="select" value={form.propertyId} onChange={change} error={formErrors.propertyId}>
          <option value="">All hotels</option>
          {hotels.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
        </Field>
        <Field label="Room type" name="type" as="select" value={form.type} onChange={change} error={formErrors.type}>
          <option value="">Any type</option>
          {ROOM_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </Field>
        <Field label="Check-in" name="checkIn" type="date" value={form.checkIn} onChange={change} error={formErrors.checkIn} />
        <Field label="Check-out" name="checkOut" type="date" value={form.checkOut} onChange={change} error={formErrors.checkOut} />
        <Field label="Min price (INR)" name="minRate" type="number" min="0" inputMode="numeric" value={form.minRate} onChange={change} error={formErrors.minRate} />
        <Field label="Max price (INR)" name="maxRate" type="number" min="0" inputMode="numeric" value={form.maxRate} onChange={change} error={formErrors.maxRate} />
        <div className="search-actions">
          <button type="submit" className="btn" data-testid="search-submit">Search</button>
          <button type="button" className="btn btn-ghost" onClick={() => setParams({})}>Clear</button>
        </div>
      </section>

      <div className="container filter-wrap">
        <form className="filter-card" onSubmit={onSubmit} noValidate aria-label="Search rooms">
          <div className="filter-grid">
            <Field label="Hotel" name="propertyId" as="select" value={form.propertyId} onChange={change} error={formErrors.propertyId}>
              <option value="">All hotels</option>
              {hotels.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </Field>
            <Field label="Check-in" name="checkIn" type="date" value={form.checkIn} onChange={change} error={formErrors.checkIn} />
            <Field label="Check-out" name="checkOut" type="date" value={form.checkOut} onChange={change} error={formErrors.checkOut} />
            <Field label="Guests" name="minCapacity" as="select" value={form.minCapacity} onChange={change} error={formErrors.minCapacity}>
              <option value="">Any</option>
              {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n === 1 ? '1 guest' : `${n} guests`}{n === 6 ? ' or more' : ''}</option>)}
            </Field>
          </div>

      {result && (
        <>
          <p className="muted" aria-live="polite">
            {plural(result.total, 'room')} found{stayNights > 0 && ` for ${plural(stayNights, 'night')}`}
            {loading && ' (updating...)'}
          </p>
          {result.data.length === 0 ? (
            <p>No rooms match. Try different dates or a wider price range.</p>
          ) : (
            <ul className="grid">
              {result.data.map((room) => (
                <li key={room.id} className="card" data-testid="room-card">
                  <Link to={`/rooms/${room.id}${datesQuery}`} className="card-link">
                    {room.imageUrl ? (
                      <RoomImage url={room.imageUrl} width={480} className="room-photo" lazy alt={ "${room.type} room ${room.roomNumber} at ${room.propertyName}" } />
                    ) : (
                      <div className="room-photo placeholder">No photo yet</div>
                    )}
                    <div className="card-body">
                      <h3>{room.propertyName}</h3>
                      <p className="muted small">{room.type} - Room {room.roomNumber} - up to {room.capacity} guests</p>
                      <p className="price">{formatInr(room.rateInr)} <span className="muted small">per night</span></p>
                      {stayNights > 0 && <p className="small">About {formatInr(stayNights * room.rateInr)} for {plural(stayNights, 'night')}</p>}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {totalPages > 1 && (
            <nav className="pager" aria-label="Pages">
              <button type="button" className="btn btn-ghost" disabled={page <= 1} onClick={() => goToPage(page - 1)}>Previous</button>
              <span className="small">Page {page} of {totalPages}</span>
              <button type="button" className="btn btn-ghost" disabled={page >= totalPages} onClick={() => goToPage(page + 1)}>Next</button>
            </nav>
          )}

          <div className="filter-foot">
            <button type="button" className="link-btn" aria-expanded={showMore} onClick={() => setShowMore((v) => !v)}>
              {showMore ? 'Fewer filters' : `More filters${extraActive ? ` (${extraActive})` : ''}`}
            </button>
            <div className="filter-actions">
              {anyFilter && <button type="button" className="link-btn" onClick={reset}>Reset</button>}
              <button type="submit" className="btn" data-testid="search-submit">Search rooms</button>
            </div>
          </div>
        </form>
      </div>

      <section id="rooms" className="container rooms-section" aria-labelledby="rooms-title">
        <div className="section-head">
          <div>
            <p className="eyebrow">Residences and suites</p>
            <h2 id="rooms-title" className="section-title">Available rooms</h2>
          </div>
          <p className="muted section-note">Choose a room to see its details, check availability and reserve your stay.</p>
        </div>

        {error && <Banner>{error}</Banner>}
        {loading && !result && <p className="muted">Loading rooms...</p>}

        {result && (
          <>
            <p className="muted" aria-live="polite">
              {plural(result.total, 'room')} found{stayNights > 0 && ` for ${plural(stayNights, 'night')}`}
              {loading && ' (updating...)'}
            </p>
            {result.data.length === 0 ? (
              <p>No rooms match. Try different dates or a wider price range.</p>
            ) : (
              <ul className="grid">
                {result.data.map((room) => (
                  <li key={room.id} className="card" data-testid="room-card">
                    <Link to={`/rooms/${room.id}${datesQuery}`} className="card-link">
                      <div className="card-media">
                        {room.imageUrl ? (
                          <RoomImage url={room.imageUrl} width={480} className="room-photo" lazy alt={`${room.type} room ${room.roomNumber} at ${room.propertyName}`} />
                        ) : (
                          <div className="room-photo placeholder">No photo yet</div>
                        )}
                        <span className="card-tag">{room.propertyName}</span>
                      </div>
                      <div className="card-body">
                        <h3>{room.type} room, {room.propertyName}</h3>
                        <p className="muted small">Room {room.roomNumber} - sleeps up to {room.capacity}</p>
                        {stayNights > 0 && <p className="small">About {formatInr(stayNights * room.rateInr)} for {plural(stayNights, 'night')}</p>}
                        <div className="card-foot">
                          <p className="price">{formatInr(room.rateInr)} <span className="muted small">per night</span></p>
                          <span className="card-cta">View details &rarr;</span>
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {totalPages > 1 && (
              <nav className="pager" aria-label="Pages">
                <button type="button" className="btn btn-ghost" disabled={page <= 1} onClick={() => goToPage(page - 1)}>Previous</button>
                <span className="small">Page {page} of {totalPages}</span>
                <button type="button" className="btn btn-ghost" disabled={page >= totalPages} onClick={() => goToPage(page + 1)}>Next</button>
              </nav>
            )}
          </>
        )}
      </section>
    </>
  );
}