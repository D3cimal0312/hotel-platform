import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Banner } from '../components/Banner.jsx';
import { formatDate, nightsBetween } from '../dates.js';
import { STATUS_LABELS, formatInr, plural } from '../format.js';

const PAGE_SIZE = 10;

export function MyBookings() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [confirmId, setConfirmId] = useState(null); // the booking whose cancel is awaiting a second click
  const [busyId, setBusyId] = useState(null);
  const [rowError, setRowError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    api.get('/api/bookings', { status, page, pageSize: PAGE_SIZE })
      .then((data) => { if (!cancelled) setResult(data); })
      .catch((err) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [status, page]);

  async function cancel(id) {
    setBusyId(id);
    setRowError('');
    try {
      const updated = await api.patch(`/api/bookings/${id}`, { status: 'cancelled' });
      setResult((r) => ({ ...r, data: r.data.map((b) => (b.id === id ? updated : b)) }));
      setConfirmId(null);
    } catch (err) {
      setRowError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  const totalPages = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;

  return (
    <>
      <h1>My bookings</h1>
      <div className="toolbar">
        <label htmlFor="status">Show</label>
        <select id="status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>

      {error && <Banner>{error}</Banner>}
      {rowError && <Banner>{rowError}</Banner>}
      {loading && !result && <p className="muted">Loading...</p>}

      {result && result.data.length === 0 && (
        <p>You have no bookings{status && ' with this status'} yet. <Link to="/">Find a room</Link>.</p>
      )}

      {result && result.data.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Hotel and room</th><th>Stay</th><th>Total</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {result.data.map((b) => (
                <tr key={b.id} data-testid="booking-row">
                  <td><strong>{b.propertyName}</strong><br /><span className="muted small">{b.roomType} {b.roomNumber} - booking #{b.id}</span></td>
                  <td>{formatDate(b.checkIn)} to {formatDate(b.checkOut)}<br /><span className="muted small">{plural(nightsBetween(b.checkIn, b.checkOut), 'night')}</span></td>
                  <td>{formatInr(b.amountInr)}</td>
                  <td><span className={`badge status-${b.status}`}>{STATUS_LABELS[b.status]}</span></td>
                  <td>
                    {b.status === 'confirmed' && (
                      confirmId === b.id ? (
                        <span className="confirm">
                          Cancel this booking?{' '}
                          <button type="button" className="btn btn-danger" disabled={busyId === b.id} onClick={() => cancel(b.id)} data-testid="confirm-cancel">
                            {busyId === b.id ? 'Cancelling...' : 'Yes, cancel'}
                          </button>{' '}
                          <button type="button" className="btn btn-ghost" onClick={() => setConfirmId(null)}>Keep it</button>
                        </span>
                      ) : (
                       <button type="button" className="btn btn-ghost" onClick={() => setConfirmId(b.id)} data-testid="cancel-booking">Cancel</button>
                      )
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <nav className="pager" aria-label="Pages">
          <button type="button" className="btn btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span className="small">Page {page} of {totalPages}</span>
          <button type="button" className="btn btn-ghost" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</button>
        </nav>
      )}
    </>
  );
}