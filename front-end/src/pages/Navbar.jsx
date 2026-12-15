import { NavLink } from "react-router-dom";

export default function Navbar() {
  const navClass = ({ isActive }) =>
    `text-sm transition-colors hover:text-[var(--accent)] ${
      isActive ? "font-semibold text-[var(--text-h)]" : "text-[var(--text)]"
    }`;

  return (
    <header className="bg-[var(--bg)]">
      <div className="mx-auto max-w-5xl px-12">
        <div className="pt-7 pb-5 text-center">
          <NavLink
            to="/mainpage"
            className="font-serif text-6xl font-bold tracking-tight"
          >
            Jargonot
          </NavLink>

          <p className="!mt-2 font-serif text-sm italic text-[var(--text)]">
            Research, made readable
          </p>
        </div>

        <nav className="flex items-center justify-center gap-9 border-t border-b-4 border-double border-[var(--text-h)] py-3">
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
