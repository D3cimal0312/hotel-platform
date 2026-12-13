import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout.jsx';
import { RequireAuth } from './components/RequireAuth.jsx';
import { StaffLayout } from './components/StaffLayout.jsx';
import { About } from './pages/About.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { Home } from './pages/Home.jsx';
import { Legal } from './pages/Legal.jsx';
import { MyBookings } from './pages/MyBookings.jsx';
import { NotFound } from './pages/NotFound.jsx';
import { RoomDetail } from './pages/RoomDetail.jsx';
import { Dashboard } from './pages/staff/Dashboard.jsx';
import { StaffHotels } from './pages/staff/StaffHotels.jsx';
import { StaffReservations } from './pages/staff/StaffReservations.jsx';
import { StaffRooms } from './pages/staff/StaffRooms.jsx';
import { StaffUsers } from './pages/staff/StaffUsers.jsx';
import { API_URL } from './config.js';
import { setUsdInr } from './format.js';

export function App() {
  const [, refreshPrices] = useState(0);

  // Load the USD/INR rate once so price labels can show rupees and dollars.
  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/api/config`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.usdInr) {
          setUsdInr(data.usdInr);
          refreshPrices((n) => n + 1);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="about" element={<About />} />
        <Route path="privacy" element={<Legal page="privacy" />} />
        <Route path="terms" element={<Legal page="terms" />} />
        <Route path="rooms/:id" element={<RoomDetail />} />
        <Route path="login" element={<AuthPage mode="login" />} />
        <Route path="register" element={<AuthPage mode="register" />} />
        <Route path="my-bookings" element={<RequireAuth roles={['user']}><MyBookings /></RequireAuth>} />

        <Route path="staff" element={<RequireAuth roles={['employee', 'admin']}><StaffLayout /></RequireAuth>}>
          <Route index element={<Navigate to="reservations" replace />} />
          <Route path="reservations" element={<StaffReservations />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="rooms" element={<StaffRooms />} />
          <Route path="hotels" element={<RequireAuth roles={['admin']}><StaffHotels /></RequireAuth>} />
          <Route path="users" element={<RequireAuth roles={['admin']}><StaffUsers /></RequireAuth>} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}