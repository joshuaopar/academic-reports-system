import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { modulesForRole } from "../config/modules";

export default function Sidebar({ open = false, onClose = () => {} }) {
  const { user, logout } = useAuth();
  const modules = modulesForRole(user.role);

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-30 bg-black/30 md:hidden" onClick={onClose} />
      )}
      <aside
        className={`fixed md:sticky top-0 left-0 z-40 h-screen w-64 flex-shrink-0 flex flex-col bg-white/80 backdrop-blur-xl border-r border-black/5 transform transition-transform duration-200 md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="px-5 pt-6 pb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-school flex items-center justify-center flex-shrink-0">
              <span className="text-white font-semibold text-lg">N</span>
            </div>
            <div>
              <p className="text-ink text-sm font-semibold leading-tight">Novic Day and Boarding</p>
              <p className="text-muted text-[11px] leading-tight">Primary School</p>
            </div>
          </div>
        </div>

        <div className="mx-4 mb-2 rounded-2xl bg-black/[0.04] px-4 py-3">
          <p className="text-ink text-sm font-medium">{user.username}</p>
          <p className="text-muted text-xs mt-0.5 capitalize">{user.role.replace("_", " ")}</p>
        </div>

        <nav className="flex-1 px-3 py-2 space-y-0.5 overflow-y-auto">
          {modules.map((m) => (
            <NavLink
              key={m.key}
              to={m.path}
              onClick={onClose}
              className={({ isActive }) =>
                `block rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive ? "bg-school/10 text-school" : "text-ink/70 hover:bg-black/5"
                }`
              }
            >
              {m.label}
            </NavLink>
          ))}
        </nav>

        <div className="px-5 py-4 border-t border-black/5">
          <button onClick={logout} className="text-sm text-muted hover:text-ink font-medium transition">
            Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
