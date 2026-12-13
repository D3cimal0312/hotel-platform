import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Banner } from '../components/Banner.jsx';
import { Field } from '../components/Field.jsx';
import { RoomImage } from '../components/RoomImage.jsx';
import { formatDate, nightsBetween, todayInIndia } from '../dates.js';
import { formatInr, plural } from '../format.js';
import { bookingSchema, validate } from '../schemas.js';

export function RoomDetail() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const today = todayInIndia();
  const staff = user?.role === 'employee' || user?.role === 'admin';

  const [room, setRoom] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState({ checkIn: params.get('checkIn') ?? '', checkOut: params.get('checkOut') ?? '', guestName: '' });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [booking, setBooking] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setRoom(null);
    setLoadError('');
    api.get(`/api/rooms/${id}`)
      .then((data) => { if (!cancelled) setRoom(data); })
      .catch((err) => { if (!cancelled) setLoadError(err.status === 404 || err.status === 400 ? 'This room could not be found.' : err.message); });
    return () => { cancelled = true; };
  }, [id]);

  const change = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    if (!user) {
      navigate('/login', { state: { from: `${location.pathname}${location.search}` } });
      return;
    }
    const { data, errors: fieldErrors } = validate(bookingSchema(today, { staff }), form);
    setErrors(fieldErrors);
    setSubmitError('');
    if (!data) return;

    setSubmitting(true);
    try {
      const body = { roomId: room.id, checkIn: data.checkIn, checkOut: data.checkOut };
      if (staff) body.guestName = data.guestName;
      setBooking(await api.post('/api/bookings', body));
    } catch (err) {
      setErrors(err.fieldErrors ?? {});
      setSubmitError(err.message); // for example: "This room is not available for those dates"
    } finally {
      setSubmitting(false);
    }
  }

  if (loadError) return <><Banner>{loadError}</Banner><Link to="/">Back to search</Link></>;
  if (!room) return <p className="muted">Loading...</p>;

  const nights = form.checkIn && form.checkOut && form.checkOut > form.checkIn ? nightsBetween(form.checkIn, form.checkOut) : 0;

  return (
    <article className="detail">
      <Link to="/" className="small">Back to search</Link>
      <div className="detail-grid">
        <div>
          {room.imageUrl ? (
          <RoomImage url={room.imageUrl} width={1000} className="detail-photo" alt={`${room.type} room ${room.roomNumber} at ${room.propertyName}`} />
          ) : (
            <div className="detail-photo placeholder">No photo yet</div>
          )}
          <h1>{room.type} room, {room.propertyName}</h1>
          <p className="muted">Room {room.roomNumber} - sleeps up to {room.capacity}</p>
          <p className="price">{formatInr(room.rateInr)} <span className="muted small">per night</span></p>
        </div>

        <aside className="panel">
          {booking ? (
            <div>
              <Banner kind="success">Booking confirmed.</Banner>
              <dl className="summary">
                <dt>Booking number</dt><dd>#{booking.id}</dd>
                <dt>Hotel</dt><dd>{booking.propertyName}</dd>
                <dt>Room</dt><dd>{booking.roomType} {booking.roomNumber}</dd>
                <dt>Stay</dt><dd>{formatDate(booking.checkIn)} to {formatDate(booking.checkOut)}</dd>
                <dt>Total</dt><dd>{formatInr(booking.amountInr)}</dd>
              </dl>
              {user?.role === 'user' && <Link to="/my-bookings" className="btn">View my bookings</Link>}
            </div>
          ) : (
            <form onSubmit={onSubmit} noValidate>
              <h2>Book this room</h2>
              {submitError && <Banner>{submitError}</Banner>}
              <Field label="Check-in" name="checkIn" type="date" min={today} value={form.checkIn} onChange={change} error={errors.checkIn} />
              <Field label="Check-out" name="checkOut" type="date" min={form.checkIn || today} value={form.checkOut} onChange={change} error={errors.checkOut} />
              {staff && <Field label="Guest name" name="guestName" value={form.guestName} onChange={change} error={errors.guestName} />}
              {nights > 0 && (
                <p className="estimate">
                  {plural(nights, 'night')} x {formatInr(room.rateInr)} = <strong>{formatInr(nights * room.rateInr)}</strong>
                  <span className="small muted"> The final price is confirmed by the server.</span>
                </p>
              )}
            <button type="submit" className="btn btn-block" disabled={submitting} data-testid="book-button">
                {submitting ? 'Booking...' : user ? 'Book now' : 'Log in to book'}
              </button>
            </form>
          )}
        </aside>
      </div>
    </article>
  );
}