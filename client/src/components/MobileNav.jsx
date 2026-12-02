import { NavLink } from "react-router-dom";
import { Compass, Home, Library, Search } from "lucide-react";

const cls = ({ isActive }) => (isActive ? "active" : "");

export default function MobileNav() {
  return (
    <nav className="mobile-nav" aria-label="Mobile navigation">
      <NavLink to="/app" end className={cls}>
        <Home /> Home
      </NavLink>
      <NavLink to="/app/search" className={cls}>
        <Search /> Search
      </NavLink>
      <NavLink to="/app/explore" className={cls}>
        <Compass /> Explore
      </NavLink>
      <NavLink to="/app/library" className={cls}>
        <Library /> Library
      </NavLink>
    </nav>
  );
}
