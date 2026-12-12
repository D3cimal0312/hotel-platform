import { useState } from 'react';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Banner } from '../../components/Banner.jsx';
import { ConfirmButton } from '../../components/ConfirmButton.jsx';
import { Field } from '../../components/Field.jsx';
import { Pager } from '../../components/Pager.jsx';
import { WalkInForm } from '../../components/WalkInForm.jsx';
import { formatDate, nightsBetween, todayInIndia } from '../../dates.js';
import { STATUS_LABELS, formatInr, plural } from '../../format.js';
import { useFetch } from '../../useFetch.js';

const TABS = [
  { status: 'confirmed', label: 'Arriving' },
  { status: 'checked_in', label: 'In house' },
  { status: 'checked_out', label: 'Departed' },
  { status: 'cancelled', label: 'Cancelled' },
  { status: '', label: 'All' },
];
const PAGE_SIZE = 20;

export function StaffReservations() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const today = todayInIndia();

  const [status, setStatus] = useState('confirmed');
  const [hotelId, setHotelId] = useState('');
  const [page, setPage] = useState(1);
  const [showWalkIn, setShowWalkIn] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState('');

  const hotels = useFetch(() => (isAdmin ? api.get('/api/properties') : Promise.resolve(null)), [isAdmin]);
  // For employees the server pins the hotel from their token, so no filter is sent.
  const list = useFetch(
    () => api.get('/api/bookings', { status, propertyId: isAdmin ? hotelId : '', page, pageSize: PAGE_SIZE }),
    [status, hotelId, page, isAdmin]
  );

  const walkInHotel = isAdmin ? hotelId : String(user.propertyId);

  async function changeStatus(id, next) {
    setBusyId(id);
    setActionError('');
    try {
      await api.patch(`/api/bookings/${id}`, { status: next });
      list.reload();
    } catch (err) {
      setActionError(err.message); // for example: someone else already changed this booking
    } finally {
      setBusyId(null);
    }
  }

  const rows = list.data?.data ?? [];

  return (
    <>
      <h1>Reservations</h1>

      <div className="toolbar">
        {isAdmin && (
          <>
            <label htmlFor="hotel">Hotel</label>
            <select id="hotel" value={hotelId} onChange={(e) => { setHotelId(e.target.value); setPage(1); }}>
              <option value="">All hotels</option>
              {(hotels.data?.data ?? []).map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
          </>
        )}
        <button type="button" className="btn" onClick={() => setShowWalkIn((v) => !v)} aria-expanded={showWalkIn}>
          {showWalkIn ? 'Close walk-in form' : '+ Walk-in booking'}
        </button>
      </div>

      {showWalkIn && (
        walkInHotel
          ? <WalkInForm key={walkInHotel} propertyId={walkInHotel} onCreated={() => list.reload()} />
          : <Banner kind="success">Choose a hotel above to add a walk-in booking.</Banner>
      )}

      <div className="tabs" role="group" aria-label="Filter by status">
        {TABS.map((t) => (
          <button key={t.label} type="button" className="tab" aria-pressed={status === t.status} onClick={() => { setStatus(t.status); setPage(1); }}>
            {t.label}
          </button>
        ))}
      </div>

      {list.error && <Banner>{list.error}</Banner>}
      {actionError && <Banner>{actionError}</Banner>}
      {list.loading && !list.data && <p className="muted">Loading...</p>}
      {list.data && rows.length === 0 && <p>No reservations here.</p>}

      {rows.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Guest</th><th>Room</th><th>Stay</th><th>Total</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id}>
                  <td>
                    <strong>{b.guestName ?? `Online guest (account #${b.userId})`}</strong>
                    <br /><span className="muted small">Booking #{b.id}{isAdmin && ` - ${b.propertyName}`}</span>
                  </td>
                  <td>{b.roomType} {b.roomNumber}</td>
                  <td>
                    {formatDate(b.checkIn)} to {formatDate(b.checkOut)}
                    <br /><span className="muted small">{plural(nightsBetween(b.checkIn, b.checkOut), 'night')}</span>
                    {b.status === 'confirmed' && b.checkIn === today && <> <span className="badge status-checked_in">Arrives today</span></>}
                    {b.status === 'checked_in' && b.checkOut === today && <> <span className="badge status-cancelled">Leaves today</span></>}
                  </td>
                  <td>{formatInr(b.amountInr)}</td>
                  <td><span className={`badge status-${b.status}`}>{STATUS_LABELS[b.status]}</span></td>
                  <td>
                    {b.status === 'confirmed' && (
                      <>
                        <button type="button" className="btn" disabled={busyId === b.id} onClick={() => changeStatus(b.id, 'checked_in')}>Check in</button>{' '}
                        <ConfirmButton label="Cancel" question="Cancel this booking?" confirmLabel="Yes, cancel" busy={busyId === b.id} onConfirm={() => changeStatus(b.id, 'cancelled')} />
                      </>
                    )}
                    {b.status === 'checked_in' && (
                      <button type="button" className="btn" disabled={busyId === b.id} onClick={() => changeStatus(b.id, 'checked_out')}>Check out</button>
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