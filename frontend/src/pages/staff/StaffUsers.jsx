import { useState } from 'react';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Banner } from '../../components/Banner.jsx';
import { Field } from '../../components/Field.jsx';
import { Pager } from '../../components/Pager.jsx';
import { formatDate } from '../../dates.js';
import { validate } from '../../schemas.js';
import { ROLES, createUserSchema, updateUserSchema } from '../../staffSchemas.js';
import { useFetch } from '../../useFetch.js';

const PAGE_SIZE = 20;

function CreateUserForm({ hotels, onCreated, onCancel }) {
  const [form, setForm] = useState({ email: '', password: '', role: 'employee', propertyId: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const change = (e) => {
    const { name, value } = e.target;
    // Only employees have a hotel, so picking another role clears it.
    setForm((f) => ({ ...f, [name]: value, ...(name === 'role' && value !== 'employee' ? { propertyId: '' } : {}) }));
  };

  async function onSubmit(e) {
    e.preventDefault();
    const { data, errors: found } = validate(createUserSchema, form);
    setErrors(found);
    setFormError('');
    if (!data) return;

    setBusy(true);
    try {
      await api.post('/api/admin/users', data);
      onCreated(`${data.email} created as ${data.role}.`);
    } catch (err) {
      setErrors(err.fieldErrors ?? {});
      setFormError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="panel" onSubmit={onSubmit} noValidate>
      <h2>Create an account</h2>
      {formError && <Banner>{formError}</Banner>}
      <div className="form-grid">
        <Field label="Email" name="email" type="email" autoComplete="off" value={form.email} onChange={change} error={errors.email} />
        <Field label="Temporary password" name="password" type="password" autoComplete="new-password" value={form.password} onChange={change} error={errors.password} />
        <Field label="Role" name="role" as="select" value={form.role} onChange={change} error={errors.role}>
          {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
        </Field>
        <Field label="Hotel (employees only)" name="propertyId" as="select" value={form.propertyId} onChange={change} disabled={form.role !== 'employee'} error={errors.propertyId}>
          <option value="">No hotel</option>
          {hotels.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
        </Field>
      </div>
      <button type="submit" className="btn" disabled={busy}>{busy ? 'Creating...' : 'Create'}</button>{' '}
      <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
    </form>
  );
}

export function StaffUsers() {
  const { user: me } = useAuth();
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [edit, setEdit] = useState(null); // { id, email, role, propertyId } while a row is being edited
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);

  const hotels = useFetch(() => api.get('/api/properties'), []);
  const list = useFetch(() => api.get('/api/admin/users', { role, page, pageSize: PAGE_SIZE }), [role, page]);

  const hotelList = hotels.data?.data ?? [];
  const hotelName = (id) => hotelList.find((h) => h.id === id)?.name ?? (id ? `Hotel #${id}` : '-');
  const rows = list.data?.data ?? [];

  async function saveEdit() {
    const { data, errors } = validate(updateUserSchema, { role: edit.role, propertyId: edit.propertyId });
    if (!data) { setActionError(Object.values(errors)[0]); return; }

    setBusy(true);
    setActionError('');
    setNotice('');
    try {
      await api.patch(`/api/admin/users/${edit.id}`, data);
      setNotice(`${edit.email} updated. Their active sessions were ended; the new rights apply when they log in again.`);
      setEdit(null);
      list.reload();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Users</h1>

      <div className="toolbar">
        <label htmlFor="role">Role</label>
        <select id="role" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
          <option value="">All</option>
          {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
        <button type="button" className="btn" onClick={() => { setNotice(''); setCreating(true); }}>+ Create account</button>
      </div>

      {notice && <Banner kind="success">{notice}</Banner>}
      {actionError && <Banner>{actionError}</Banner>}

      {creating && (
        <CreateUserForm
          hotels={hotelList}
          onCancel={() => setCreating(false)}
          onCreated={(message) => { setCreating(false); setNotice(message); list.reload(); }}
        />
      )}

      {list.error && <Banner>{list.error}</Banner>}
      {list.loading && !list.data && <p className="muted">Loading...</p>}

      {rows.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Email</th><th>Role</th><th>Hotel</th><th>Created</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {rows.map((u) => {
                const isMe = u.id === me.id;
                const editing = edit?.id === u.id;
                return (
                  <tr key={u.id}>
                    <td>{u.email} {isMe && <span className="badge">you</span>}</td>
                    <td>
                      {editing ? (
                        <select
                          aria-label={`Role for ${u.email}`}
                          value={edit.role}
                          onChange={(e) => setEdit((s) => ({ ...s, role: e.target.value, propertyId: e.target.value === 'employee' ? s.propertyId : '' }))}
                        >
                          {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                        </select>
                      ) : <span className="badge">{u.role}</span>}
                    </td>
                    <td>
                      {editing ? (
                        <select
                          aria-label={`Hotel for ${u.email}`}
                          value={edit.propertyId}
                          disabled={edit.role !== 'employee'}
                          onChange={(e) => setEdit((s) => ({ ...s, propertyId: e.target.value }))}
                        >
                          <option value="">No hotel</option>
                          {hotelList.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                        </select>
                      ) : hotelName(u.propertyId)}
                    </td>
                    <td>{u.createdAt ? formatDate(u.createdAt.slice(0, 10)) : '-'}</td>
                    <td>
                      {editing ? (
                        <>
                          <button type="button" className="btn" disabled={busy} onClick={saveEdit}>{busy ? 'Saving...' : 'Save'}</button>{' '}
                          <button type="button" className="btn btn-ghost" onClick={() => setEdit(null)}>Cancel</button>
                        </>
                      ) : isMe ? (
                        <span className="muted small">Cannot change your own role</span>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => { setNotice(''); setActionError(''); setEdit({ id: u.id, email: u.email, role: u.role, propertyId: u.propertyId ? String(u.propertyId) : '' }); }}
                        >
                          Change role
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {list.data && <Pager page={page} pageSize={PAGE_SIZE} total={list.data.total} onPage={setPage} />}
    </>
  );
}