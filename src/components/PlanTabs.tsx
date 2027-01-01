import { NavLink } from 'react-router-dom';

export function PlanTabs() {
  return (
    <div className="chips">
      <NavLink to="/plan" className={({ isActive }) => (isActive ? 'button chip on' : 'button chip')}>
        Crop plan
      </NavLink>
      <NavLink to="/trays" className={({ isActive }) => (isActive ? 'button chip on' : 'button chip')}>
        Seedling trays
      </NavLink>
    </div>
  );
}
