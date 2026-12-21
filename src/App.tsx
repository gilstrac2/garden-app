import { HashRouter, NavLink, Route, Routes } from 'react-router-dom';
import { Log } from './pages/Log';
import { PlantDetail, Plants } from './pages/Plants';
import { PlantingPage } from './pages/PlantingPage';
import { Settings } from './pages/Settings';
import { SpotPage } from './pages/Spot';
import { Today } from './pages/Today';
import { Yard } from './pages/Yard';

const TABS = [
  { to: '/', label: 'Today', icon: '☀' },
  { to: '/yard', label: 'Yard', icon: '▦' },
  { to: '/plants', label: 'Plants', icon: '❦' },
  { to: '/log', label: 'Journal', icon: '✎' },
  { to: '/settings', label: 'Settings', icon: '⚙' },
];

export default function App() {
  return (
    <HashRouter>
      <main>
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/yard" element={<Yard />} />
          <Route path="/spot/:id" element={<SpotPage />} />
          <Route path="/planting/:id" element={<PlantingPage />} />
          <Route path="/plants" element={<Plants />} />
          <Route path="/plants/:id" element={<PlantDetail />} />
          <Route path="/log" element={<Log />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
      <nav className="tabs">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.to === '/'}>
            <span aria-hidden="true">{t.icon}</span>
            {t.label}
          </NavLink>
        ))}
      </nav>
    </HashRouter>
  );
}
