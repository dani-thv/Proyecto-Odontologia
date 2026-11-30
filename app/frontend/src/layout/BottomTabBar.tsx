import { NavLink } from "react-router-dom";
import { NAV } from "./nav";

export default function BottomTabBar() {
  return (
    <nav className="bottom-tab-bar" aria-label="Navegación principal">
      <div className="bottom-tab-bar-inner">
        {NAV.map(({ path, label, Icon }) => (
          <NavLink key={path} to={path} className={({ isActive }) => `bottom-tab-item${isActive ? " active" : ""}`}>
            {({ isActive }) => (
              <>
                <Icon size={22} strokeWidth={isActive ? 2.5 : 1.8} />
                <span className={path === "/tratamientos" ? "text-[9px]" : undefined}>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
