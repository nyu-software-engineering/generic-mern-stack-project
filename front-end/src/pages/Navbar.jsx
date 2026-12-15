import { NavLink } from "react-router-dom";

export default function Navbar() {
  const navClass = ({ isActive }) =>
    `text-sm transition-colors hover:text-[var(--accent)] ${
      isActive ? "font-semibold text-[var(--text-h)]" : "text-[var(--text)]"
    }`;

  return (
    <header className="border-b-4 border-double border-[var(--text-h)] bg-[var(--bg)]">
      {" "}
      <div className="mx-auto flex max-w-[1126px] items-center justify-between px-15 py-5">
        <NavLink
          to="/mainpage"
          className="font-serif text-2xl tracking-tight text-[var(--text-h)]"
        >
          Jargonot
        </NavLink>

        <nav className="flex items-center gap-8">
          <NavLink to="/mainpage" className={navClass}>
            Home
          </NavLink>

          <NavLink to="/articles" className={navClass}>
            Explore
          </NavLink>

          <NavLink to="/favorites" className={navClass}>
            Reading List
          </NavLink>

          <NavLink to="/dashboard" className={navClass}>
            My Dashboard
          </NavLink>
        </nav>
      </div>
    </header>
  );
}
