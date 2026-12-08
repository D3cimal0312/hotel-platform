import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout.jsx';
import { RequireAuth } from './components/RequireAuth.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { Home } from './pages/Home.jsx';
import { MyBookings } from './pages/MyBookings.jsx';
import { NotFound } from './pages/NotFound.jsx';
import { RoomDetail } from './pages/RoomDetail.jsx';
    
export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="rooms/:id" element={<RoomDetail />} />
        <Route path="login" element={<AuthPage mode="login" />} />
        <Route path="register" element={<AuthPage mode="register" />} />
        <Route path="my-bookings" element={<RequireAuth roles={['user']}><MyBookings /></RequireAuth>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}