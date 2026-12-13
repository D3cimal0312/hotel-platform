import { useState } from 'react';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Banner } from '../../components/Banner.jsx';
import { ConfirmButton } from '../../components/ConfirmButton.jsx';
import { Field } from '../../components/Field.jsx';
import { Pager } from '../../components/Pager.jsx';
import { RoomImage } from '../../components/RoomImage.jsx';
import { imageSrc } from '../../config.js';
import { formatInr } from '../../format.js';
import { checkImageFile } from '../../imageCheck.js';
import { validate } from '../../schemas.js';
import { ROOM_TYPES, createRoomSchema, roomSchema } from '../../staffSchemas.js';
import { useFetch } from '../../useFetch.js';

const PAGE_SIZE = 20;

function PhotoCell({ room, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow choosing the same file again later
    if (!file) return;
    const problem = checkImageFile(file);
    if (problem) { setError(problem); return; }

    setBusy(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('image', file); // the field name the API expects
      await api.upload(`/api/rooms/${room.id}/image`, formData);
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError('');
    try {
      await api.del(`/api/rooms/${room.id}/image`);
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="photo-cell">
      {room.imageUrl ? <RoomImage url={room.imageUrl} width={192} className="thumb" alt="" />: <div className="thumb placeholder small">None</div>}
      <label className="btn btn-ghost file-btn">
        {busy ? 'Working...' : room.imageUrl ? 'Change' : 'Add photo'}
        <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={pick} disabled={busy} />
      </label>
      {room.imageUrl && <ConfirmButton label="Remove" question="Remove photo?" busy={busy} onConfirm={remove} />}
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}

function RoomForm({ room, hotels, onSaved, onCancel }) {
  const creating = !room;
  const [form, setForm] = useState({
    propertyId: '',
    roomNumber: room?.roomNumber ?? '',
    type: room?.type ?? '',
    rateInr: room ? String(room.rateInr) : '',
    capacity: room ? String(room.capacity) : '2',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const change = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    const { data, errors: found } = validate(creating ? createRoomSchema : roomSchema, form);
    setErrors(found);
    setFormError('');
    if (!data) return;

    setBusy(true);
    try {
      if (creating) {
        await api.post('/api/rooms', data);
      } else {
        // The API rejects unknown fields (such as propertyId) on update, so send only these four.
        await api.patch(`/api/rooms/${room.id}`, { roomNumber: data.roomNumber, type: data.type, rateInr: data.rateInr, capacity: data.capacity });
      }
      onSaved(`Room ${data.roomNumber} ${creating ? 'created' : 'updated'}.`);
    } catch (err) {
      setErrors(err.fieldErrors ?? {});
      setFormError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="panel" onSubmit={onSubmit} noValidate>
      <h2>{creating ? 'Add a room' : `Edit room ${room.roomNumber}`}</h2>
      {formError && <Banner>{formError}</Banner>}
      <div className="form-grid">
        {creating && (
          <Field label="Hotel" name="propertyId" as="select" value={form.propertyId} onChange={change} error={errors.propertyId}>
            <option value="">Choose a hotel</option>
            {hotels.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
          </Field>
        )}
        <Field label="Room number" name="roomNumber" value={form.roomNumber} onChange={change} error={errors.roomNumber} />
        <Field label="Type" name="type" as="select" value={form.type} onChange={change} error={errors.type}>
          <option value="">Choose a type</option>
          {ROOM_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </Field>
        <Field label="Rate per night (INR)" name="rateInr" type="number" min="1" inputMode="decimal" value={form.rateInr} onChange={change} error={errors.rateInr} />
        <Field label="Sleeps" name="capacity" type="number" min="1" max="10" value={form.capacity} onChange={change} error={errors.capacity} />
      </div>
      <button type="submit" className="btn" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>{' '}
      <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
    </form>
  );
}

export function StaffRooms() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';

  const [hotelId, setHotelId] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null); // null, 'new', or a room
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const propertyId = isAdmin ? hotelId : String(user.propertyId);
  const hotels = useFetch(() => (isAdmin ? api.get('/api/properties') : Promise.resolve(null)), [isAdmin]);
  const list = useFetch(() => api.get('/api/rooms', { propertyId, page, pageSize: PAGE_SIZE }), [propertyId, page]);
  const hotelList = hotels.data?.data ?? [];

  async function deleteRoom(room) {
    setBusyId(room.id);
    setActionError('');
    setNotice('');
    try {
      await api.del(`/api/rooms/${room.id}`);
      setNotice(`Room ${room.roomNumber} deleted.`);
      list.reload();
    } catch (err) {
      setActionError(err.message); // for example: this room has bookings and cannot be deleted
    } finally {
      setBusyId(null);
    }
  }

  const rows = list.data?.data ?? [];

  return (
    <>
      <h1>Rooms</h1>

      <div className="toolbar">
        {isAdmin && (
          <>
            <label htmlFor="hotel">Hotel</label>
            <select id="hotel" value={hotelId} onChange={(e) => { setHotelId(e.target.value); setPage(1); }}>
              <option value="">All hotels</option>
              {hotelList.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
            <button type="button" className="btn" onClick={() => { setNotice(''); setEditing('new'); }}>+ Add room</button>
          </>
        )}
      </div>

      {notice && <Banner kind="success">{notice}</Banner>}
      {actionError && <Banner>{actionError}</Banner>}

      {editing && (
        <RoomForm
          key={editing === 'new' ? 'new' : editing.id}
          room={editing === 'new' ? null : editing}
          hotels={hotelList}
          onCancel={() => setEditing(null)}
          onSaved={(message) => { setEditing(null); setNotice(message); list.reload(); }}
        />
      )}

      {list.error && <Banner>{list.error}</Banner>}
      {list.loading && !list.data && <p className="muted">Loading...</p>}
      {list.data && rows.length === 0 && <p>No rooms found.</p>}

      {rows.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Photo</th><th>Room</th><th>Type</th><th>Rate</th><th>Sleeps</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><PhotoCell room={r} onChanged={() => { setNotice(''); list.reload(); }} /></td>
                  <td><strong>{r.roomNumber}</strong><br /><span className="muted small">{r.propertyName}</span></td>
                  <td>{r.type}</td>
                  <td>{formatInr(r.rateInr)}</td>
                  <td>{r.capacity}</td>
                  <td>
                    <button type="button" className="btn btn-ghost" onClick={() => { setNotice(''); setEditing(r); }}>Edit</button>{' '}
                    {isAdmin && (
                      <ConfirmButton label="Delete" question="Delete this room?" confirmLabel="Yes, delete" busy={busyId === r.id} onConfirm={() => deleteRoom(r)} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {list.data && <Pager page={page} pageSize={PAGE_SIZE} total={list.data.total} onPage={setPage} />}
    </>
  );
}