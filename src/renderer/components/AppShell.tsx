import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";

interface AppShellProps {
  children: ReactNode;
}

const navItems = [
  { to: "/", label: "Dictation", end: true },
  { to: "/history", label: "History" },
  { to: "/vocabulary", label: "Vocabulary" },
  { to: "/settings", label: "Settings" },
  { to: "/about", label: "About" }
];

export function AppShell({ children }: AppShellProps): JSX.Element {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <h1 className="app-title">VoxLedger</h1>
        <nav className="nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="content">{children}</main>
    </div>
  );
}
