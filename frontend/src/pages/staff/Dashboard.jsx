import { useState } from 'react';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Banner } from '../../components/Banner.jsx';
import { Field } from '../../components/Field.jsx';
import { addDays, formatDate, todayInIndia } from '../../dates.js';
import { formatInr, plural } from '../../format.js';
import { presetRange } from '../../ranges.js';
import { rangeSchema } from '../../staffSchemas.js';
import { validate } from '../../schemas.js';
import { useFetch } from '../../useFetch.js';

const pct = (n) => `${n.toFixed(1)}%`;

function Kpi({ label, value, hint }) {
  return (
    <div className="kpi">
      <p className="kpi-label">{label}</p>
      <p className="kpi-value">{value}</p>
      {hint && <p className="small muted">{hint}</p>}
    </div>
  );
}

export function Dashboard() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const today = todayInIndia();

  const [form, setForm] = useState({ ...presetRange('last30', today), propertyId: '' });
  const [applied, setApplied] = useState(form); // what the report currently shows
  const [errors, setErrors] = useState({});

  const hotels = useFetch(() => (isAdmin ? api.get('/api/properties') : Promise.resolve(null)), [isAdmin]);
  // The API range excludes its end date, so one day is added to "until".
  const report = useFetch(
    () => api.get('/api/dashboard', {
      from: applied.from,
      to: addDays(applied.until, 1),
      propertyId: isAdmin ? applied.propertyId : '',
    }),
    [applied.from, applied.until, applied.propertyId, isAdmin]
  );

  const change = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  function onSubmit(e) {
    e.preventDefault();
    const { data, errors: found } = validate(rangeSchema, form);
    setErrors(found);
    if (data) setApplied({ ...form });
  }

  function usePreset(name) {
    const next = { ...form, ...presetRange(name, today) };
    setForm(next);
    setApplied(next);
    setErrors({});
  }

  const data = report.data;
  const rows = data ? [...data.byProperty].sort((a, b) => b.revpar - a.revpar) : [];

  return (
    <>
      <h1>Dashboard</h1>

      <form className="search" onSubmit={onSubmit} noValidate>
        <Field label="From" name="from" type="date" value={form.from} onChange={change} error={errors.from} />
        <Field label="Until (included)" name="until" type="date" value={form.until} onChange={change} error={errors.until} />
        {isAdmin && (
          <Field label="Hotel" name="propertyId" as="select" value={form.propertyId} onChange={change}>
            <option value="">All hotels</option>
            {(hotels.data?.data ?? []).map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
          </Field>
        )}
        <div className="search-actions">
          <button type="submit" className="btn">Apply</button>
        </div>
      </form>

      <div className="tabs" role="group" aria-label="Quick ranges">
        <button type="button" className="tab" onClick={() => usePreset('last30')}>Last 30 days</button>
        <button type="button" className="tab" onClick={() => usePreset('month')}>This month</button>
        <button type="button" className="tab" onClick={() => usePreset('next30')}>Next 30 days</button>
      </div>

      {report.error && <Banner>{report.error}</Banner>}
      {report.loading && !data && <p className="muted">Loading...</p>}

      {data && (
        <>
          <p className="muted" aria-live="polite">
            {formatDate(applied.from)} to {formatDate(applied.until)} ({plural(data.days, 'day')})
            {!isAdmin && rows[0] && <> - {rows[0].propertyName}</>}
            {report.loading && ' (updating...)'}
          </p>

          <div className="kpis">
            <Kpi label="Occupancy" value={pct(data.totals.occupancyRate)} hint={`${data.totals.roomNightsSold} of ${data.totals.roomNightsAvailable} room-nights sold`} />
            <Kpi label="ADR" value={formatInr(data.totals.adr)} hint="Average daily rate: revenue / room-nights sold" />
            <Kpi label="RevPAR" value={formatInr(data.totals.revpar)} hint="Revenue per available room: occupancy x ADR" />
            <Kpi label="Revenue" value={formatInr(data.totals.revenueInr)} hint="Cancelled bookings are excluded" />
          </div>

          {rows.length > 1 && (
            <>
              <h2>By hotel (best RevPAR first)</h2>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Hotel</th><th>Rooms</th><th>Occupancy</th><th>ADR</th><th>RevPAR</th><th>Revenue</th></tr></thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.propertyId}>
                        <td>{r.propertyName}</td>
                        <td>{r.rooms}</td>
                        <td>
                          <div className="bar" role="img" aria-label={`Occupancy ${pct(r.occupancyRate)}`}>
                            <div className="bar-fill" style={{ width: `${Math.min(100, r.occupancyRate)}%` }} />
                          </div>
                          <span className="small">{pct(r.occupancyRate)}</span>
                        </td>
                        <td>{formatInr(r.adr)}</td>
                        <td>{formatInr(r.revpar)}</td>
                        <td>{formatInr(r.revenueInr)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}