import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';

export default function Navbar() {
  const nav             = useNavigate();
  const { pathname }    = useLocation();
  const { user, logout, isAdmin, isLogged } = useAuth();
  const [open, setOpen] = useState(false);
  const [isDark, setIsDark] = useState(() => {
    // Migrate from old localStorage key if new one doesn't exist
    const newKey = 'cityon-theme';
    const oldKey = 'cidadeativa-theme';
    const savedTheme = localStorage.getItem(newKey) ?? localStorage.getItem(oldKey);
    
    if (savedTheme && !localStorage.getItem(newKey) && localStorage.getItem(oldKey)) {
      localStorage.setItem(newKey, savedTheme);
      localStorage.removeItem(oldKey);
    }
    
    if (savedTheme) return savedTheme === 'dark';
    return false;
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    root.dataset.theme = isDark ? 'dark' : 'light';
    localStorage.setItem('cityon-theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  const handleLogout = () => { logout(); nav('/'); setOpen(false); };

  const link = (to, label) => (
    <Link
      to={to}
      onClick={() => setOpen(false)}
      className={`text-sm font-medium transition-colors ${
        pathname === to ? 'text-brand' : 'text-slate-600 hover:text-brand dark:text-slate-300 dark:hover:text-brand'
      }`}
    >
      {label}
    </Link>
  );

  return (
    <nav className="bg-white border-b border-slate-200 sticky top-0 z-50 dark:bg-slate-900 dark:border-slate-700">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 font-extrabold text-brand text-xl">
          CityOn
        </Link>

        {/* Desktop links */}
        <div className="hidden md:flex items-center gap-6">
          {link('/', 'Início')}
          {link('/mapa', 'Mapa')}
          {link('/dashboard', 'Dashboard')}
          {isAdmin && link('/admin', 'Admin')}
        </div>

        {/* Auth – desktop */}
        <div className="hidden md:flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsDark(!isDark)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-lg text-slate-700 transition-colors hover:border-brand hover:text-brand dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
            aria-label={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
            title={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
          >
            <i className={`fa-solid ${isDark ? 'fa-sun' : 'fa-moon'}`} />
          </button>
          {isLogged ? (
            <>
              <Link to="/registrar"
                className="btn-primary text-sm py-1.5 flex items-center gap-1.5">
                <i className="fa-solid fa-plus" /> Reportar
              </Link>
              <Link to="/perfil"
                className="w-8 h-8 rounded-full bg-brand text-white flex items-center justify-center text-sm font-bold uppercase"
                title={user?.nome}>
                {user?.nome?.[0]}
              </Link>
              <button onClick={handleLogout}
                className="text-sm text-slate-500 hover:text-red-600 transition-colors dark:text-slate-300 dark:hover:text-red-400">
                Sair
              </button>
            </>
          ) : (
            <>
              {link('/login', 'Entrar')}
              <Link to="/cadastro" className="btn-primary text-sm">Cadastrar</Link>
            </>
          )}
        </div>

        {/* Mobile toggle */}
        <div className="md:hidden flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsDark(!isDark)}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-lg text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
            aria-label={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
            title={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
          >
            <i className={`fa-solid ${isDark ? 'fa-sun' : 'fa-moon'}`} />
          </button>
          <button onClick={() => setOpen(!open)} className="p-2 text-slate-600 text-xl dark:text-slate-200">
            {open ? '✕' : '☰'}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {open && (
        <div className="md:hidden bg-white border-t border-slate-100 px-4 py-4 flex flex-col gap-4 dark:bg-slate-900 dark:border-slate-700">
          {link('/', 'Início')}
          {link('/mapa', 'Mapa')}
          {link('/dashboard', 'Dashboard')}
          {isAdmin && link('/admin', 'Admin')}
          {isLogged ? (
            <>
              {link('/registrar', <><i className="fa-solid fa-plus mr-1.5" />Reportar</>)}
              {link('/perfil', 'Meu Perfil')}
              <button onClick={handleLogout}
                className="text-sm text-left text-red-600 font-medium">
                Sair
              </button>
            </>
          ) : (
            <>
              {link('/login', 'Entrar')}
              {link('/cadastro', 'Cadastrar')}
            </>
          )}
        </div>
      )}
    </nav>
  );
}
