import { useState } from 'react';
import { api } from '../api.js';
import { isRealDate, todayInIndia } from '../dates.js';
import { formatInr } from '../format.js';
import { bookingSchema, validate } from '../schemas.js';
import { useFetch } from '../useFetch.js';
import { Banner } from './Banner.jsx';
import { Field } from './Field.jsx';

// Front-desk booking for a guest standing at the counter. Once both dates are valid,
// only rooms that are free for those dates are offered.
export function WalkInForm({ propertyId, onCreated }) {
  const today = todayInIndia();
  const [form, setForm] = useState({ roomId: '', checkIn: '', checkOut: '', guestName: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [created, setCreated] = useState(null);
  const [busy, setBusy] = useState(false);

  const datesOk = isRealDate(form.checkIn) && isRealDate(form.checkOut) && form.checkOut > form.checkIn;
  const from = datesOk ? form.checkIn : '';
  const to = datesOk ? form.checkOut : '';
  const rooms = useFetch(
    () => api.get('/api/rooms', { propertyId, pageSize: 100, checkIn: from, checkOut: to }),
    [propertyId, from, to]
  );

  const roomList = rooms.data?.data ?? [];
  const selectedRoom = roomList.find((r) => String(r.id) === form.roomId); // undefined if it just became unavailable

  const change = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    const { data, errors: found } = validate(bookingSchema(today, { staff: true }), form);
    const problems = { ...found };
    if (!selectedRoom) problems.roomId = 'Choose a room';
    setErrors(problems);
    setFormError('');
    setCreated(null);
    if (!data || problems.roomId) return;

    setBusy(true);
    try {
      const booking = await api.post('/api/bookings', {
        roomId: selectedRoom.id, checkIn: data.checkIn, checkOut: data.checkOut, guestName: data.guestName,
      });
      setCreated(booking);
      setForm({ roomId: '', checkIn: '', checkOut: '', guestName: '' });
      onCreated(booking);
    } catch (err) {
      setErrors(err.fieldErrors ?? {});
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel" onSubmit={onSubmit} noValidate>
      <h2>Walk-in booking</h2>
      {formError && <Banner>{formError}</Banner>}
      {created && (
        <Banner kind="success">
          Booking #{created.id} created for {created.guestName}: {created.propertyName} room {created.roomNumber}, total {formatInr(created.amountInr)}.
        </Banner>
      )}
      <div className="form-grid">
        <Field label="Check-in" name="checkIn" type="date" min={today} value={form.checkIn} onChange={change} error={errors.checkIn} />
        <Field label="Check-out" name="checkOut" type="date" min={form.checkIn || today} value={form.checkOut} onChange={change} error={errors.checkOut} />
        <Field label={datesOk ? 'Room (free for these dates)' : 'Room'} name="roomId" as="select" value={selectedRoom ? form.roomId : ''} onChange={change} error={errors.roomId}>
          <option value="">{rooms.loading && !rooms.data ? 'Loading rooms...' : 'Choose a room'}</option>
          {roomList.map((r) => <option key={r.id} value={r.id}>{r.type} {r.roomNumber} - {formatInr(r.rateInr)}</option>)}
        </Field>
        <Field label="Guest name" name="guestName" value={form.guestName} onChange={change} error={errors.guestName} />
      </div>
      {rooms.error && <p className="field-error">{rooms.error}</p>}
      {datesOk && roomList.length === 0 && !rooms.loading && <p className="muted small">No rooms are free for these dates.</p>}
      <button type="submit" className="btn" disabled={busy}>{busy ? 'Booking...' : 'Create booking'}</button>
    </form>
  );
}