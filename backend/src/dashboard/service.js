import { query } from '../db.js';
import { AppError } from '../errors.js';
import { nightsBetween } from '../cleaning/index.js';

const round2 = (x) => Math.round(x * 100) / 100;

// Division by zero gives 0, never NaN or Infinity.
function kpis(rooms, days, sold, revenue) {
  const available = rooms * days;
  return {
    rooms,
    roomNightsAvailable: available,
    roomNightsSold: sold,
    revenueInr: round2(revenue),
    occupancyRate: available ? round2((sold / available) * 100) : 0,
    adr: sold ? round2(revenue / sold) : 0,
    revpar: available ? round2(revenue / available) : 0,
  };
}

// One query returns a row per hotel; the totals are summed from those rows.
// "ov" is how many of a stay's nights fall inside the window [from, to).
const SQL = `
  WITH stays AS (
    SELECT r.property_id,
           GREATEST(0, LEAST(b.check_out, $2::date) - GREATEST(b.check_in, $1::date)) AS ov,
           (b.check_out - b.check_in) AS nights,
           b.amount_inr
    FROM bookings b
    JOIN rooms r ON r.id = b.room_id
    WHERE b.status <> 'cancelled' AND b.check_in < $2::date AND b.check_out > $1::date
  ),
  sold AS (
    SELECT property_id, SUM(ov)::int AS sold, SUM(amount_inr * ov / nights) AS revenue
    FROM stays GROUP BY property_id
  ),
  inventory AS (
    SELECT property_id, count(*)::int AS rooms FROM rooms GROUP BY property_id
  )
  SELECT p.id, p.name,
         COALESCE(inventory.rooms, 0) AS rooms,
         COALESCE(sold.sold, 0) AS sold,
         COALESCE(sold.revenue, 0) AS revenue
  FROM properties p
  LEFT JOIN inventory ON inventory.property_id = p.id
  LEFT JOIN sold ON sold.property_id = p.id`;

export async function getDashboard({ from, to, propertyId }) {
  const days = nightsBetween(from, to);
  const params = [from, to];
  let filter = '';
  if (propertyId) {
    params.push(propertyId);
    filter = 'WHERE p.id = $3';
  }

  const { rows } = await query(`${SQL} ${filter} ORDER BY p.id`, params);
  if (propertyId && rows.length === 0) throw new AppError(404, 'Hotel not found');

  const byProperty = rows.map((r) => ({
    propertyId: r.id,
    propertyName: r.name,
    ...kpis(r.rooms, days, r.sold, Number(r.revenue)),
  }));

  const sum = (field) => rows.reduce((total, r) => total + Number(r[field]), 0);
  return {
    from,
    to,
    days,
    propertyId: propertyId ?? null,
    totals: kpis(sum('rooms'), days, sum('sold'), sum('revenue')),
    byProperty,
  };
}