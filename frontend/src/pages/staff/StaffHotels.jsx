import { useState } from 'react';
import { api } from '../../api.js';
import { Banner } from '../../components/Banner.jsx';
import { ConfirmButton } from '../../components/ConfirmButton.jsx';
import { Field } from '../../components/Field.jsx';
import { validate } from '../../schemas.js';
import { propertySchema } from '../../staffSchemas.js';
import { useFetch } from '../../useFetch.js';

function HotelForm({ hotel, onSaved, onCancel }) {
  const creating = !hotel;
  const [form, setForm] = useState({
    name: hotel?.name ?? '',
    city: hotel?.city ?? 'Mumbai',
    address: hotel?.address ?? '',
    description: hotel?.description ?? '',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const change = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    const { data, errors: found } = validate(propertySchema, form);
    setErrors(found);
    setFormError('');
    if (!data) return;

    setBusy(true);
    try {
      if (creating) await api.post('/api/properties', data);
      else await api.patch(`/api/properties/${hotel.id}`, data);
      onSaved(`${data.name} ${creating ? 'created' : 'updated'}.`);
    } catch (err) {
      setErrors(err.fieldErrors ?? {});
      setFormError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="panel" onSubmit={onSubmit} noValidate>
      <h2>{creating ? 'Add a hotel' : `Edit ${hotel.name}`}</h2>
      {formError && <Banner>{formError}</Banner>}
      <div className="form-grid">
        <Field label="Name" name="name" value={form.name} onChange={change} error={errors.name} />
        <Field label="City" name="city" value={form.city} onChange={change} error={errors.city} />
        <Field label="Address" name="address" value={form.address} onChange={change} error={errors.address} />
        <Field label="Description" name="description" as="textarea" rows="3" value={form.description} onChange={change} error={errors.description} />
      </div>
      <button type="submit" className="btn" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button>{' '}
      <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
    </form>
  );
}

export function StaffHotels() {
  const list = useFetch(() => api.get('/api/properties'), []);
  const [editing, setEditing] = useState(null); // null, 'new', or a hotel
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState(null);

  async function deleteHotel(hotel) {
    setBusyId(hotel.id);
    setActionError('');
    setNotice('');
    try {
      await api.del(`/api/properties/${hotel.id}`);
      setNotice(`${hotel.name} deleted.`);
      list.reload();
    } catch (err) {
      setActionError(err.message); // for example: this hotel still has rooms or staff
    } finally {
      setBusyId(null);
    }
  }

  const rows = list.data?.data ?? [];

  return (
    <>
      <h1>Hotels</h1>
      <div className="toolbar">
        <button type="button" className="btn" onClick={() => { setNotice(''); setEditing('new'); }}>+ Add hotel</button>
      </div>

      {notice && <Banner kind="success">{notice}</Banner>}
      {actionError && <Banner>{actionError}</Banner>}

      {editing && (
        <HotelForm
          key={editing === 'new' ? 'new' : editing.id}
          hotel={editing === 'new' ? null : editing}
          onCancel={() => setEditing(null)}
          onSaved={(message) => { setEditing(null); setNotice(message); list.reload(); }}
        />
      )}

      {list.error && <Banner>{list.error}</Banner>}
      {list.loading && !list.data && <p className="muted">Loading...</p>}

      {rows.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>City</th><th>Address</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {rows.map((h) => (
                <tr key={h.id}>
                  <td><strong>{h.name}</strong></td>
                  <td>{h.city}</td>
                  <td>{h.address ?? <span className="muted">-</span>}</td>
                  <td>
                    <button type="button" className="btn btn-ghost" onClick={() => { setNotice(''); setEditing(h); }}>Edit</button>{' '}
                    <ConfirmButton label="Delete" question="Delete this hotel?" confirmLabel="Yes, delete" busy={busyId === h.id} onConfirm={() => deleteHotel(h)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}