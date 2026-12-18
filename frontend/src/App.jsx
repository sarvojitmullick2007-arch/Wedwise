import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { Dashboard } from './pages/Dashboard';
import { GuestsPage } from './pages/GuestsPage';
import { VenuePage } from './pages/VenuePage';
import { SeatingPage } from './pages/SeatingPage';
import { PreferencesPage } from './pages/PreferencesPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/guests" element={<GuestsPage />} />
          <Route path="/venue" element={<VenuePage />} />
          <Route path="/seating" element={<SeatingPage />} />
          <Route path="/preferences" element={<PreferencesPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;