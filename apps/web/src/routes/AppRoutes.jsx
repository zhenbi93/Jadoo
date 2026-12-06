import { Navigate, Route, Routes } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout.jsx';
import TripLayout from '../layouts/TripLayout.jsx';
import CreateTripPage, { EditTripPage } from '../pages/CreateTripPage.jsx';
import EventDetailPage from '../pages/EventDetailPage.jsx';
import ExpensesPage from '../pages/ExpensesPage.jsx';
import ExplorePage from '../pages/ExplorePage.jsx';
import ItineraryPage from '../pages/ItineraryPage.jsx';
import JournalPage from '../pages/JournalPage.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import MemoriesPage from '../pages/MemoriesPage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';
import RegisterPage from '../pages/RegisterPage.jsx';
import StatusPage from '../pages/StatusPage.jsx';
import TripsPage from '../pages/TripsPage.jsx';
import { paths } from './paths.js';
import RequireAuth from './RequireAuth.jsx';

// Route tree. See docs/routes.md for the URL table and navigation map.
export default function AppRoutes() {
  return (
    <Routes>
      <Route index element={<Navigate to={paths.trips()} replace />} />
      <Route path="login" element={<LoginPage />} />
      <Route path="register" element={<RegisterPage />} />
      <Route path="status" element={<StatusPage />} />

      {/* Pages for logged-in users, with the site navigation bar. */}
      <Route element={<RequireAuth />}>
        <Route element={<MainLayout />}>
          <Route path="trips">
            <Route index element={<TripsPage />} />
            <Route path="new" element={<CreateTripPage />} />
            <Route path=":tripId/edit" element={<EditTripPage />} />

            <Route path=":tripId" element={<TripLayout />}>
              <Route index element={<Navigate to="explore" replace />} />
              <Route path="explore" element={<ExplorePage />} />
              <Route path="itinerary" element={<ItineraryPage />} />
              <Route path="itinerary/:date" element={<ItineraryPage />} />
              <Route path="journal" element={<JournalPage />} />
              <Route path="journal/:date" element={<JournalPage />} />
              <Route path="memories" element={<MemoriesPage />} />
              <Route path="expenses" element={<ExpensesPage />} />
            </Route>

            {/* Event and gallery page: inside the trip, but without the tab bar. */}
            <Route path=":tripId/events/:eventId" element={<EventDetailPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
