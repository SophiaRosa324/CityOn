import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';

function readThemePreferences() {
  try {
    const accessibility = JSON.parse(localStorage.getItem('CityOn-accessibility') || '{}');
    const highContrast = accessibility.contrast === 'high';
    const savedTheme = localStorage.getItem('CityOn-theme');
    return {
      highContrast,
      isDark: highContrast || savedTheme === 'dark',
    };
  } catch {
    return { highContrast: false, isDark: false };
  }
}

export default function Navbar() {
  const nav             = useNavigate();
  const { pathname }    = useLocation();
  const { user, logout, isAdmin, isLogged } = useAuth();
  const [open, setOpen] = useState(false);
  const [themePreferences, setThemePreferences] = useState(readThemePreferences);
  const { isDark, highContrast } = themePreferences;

  useEffect(() => {
    const root = document.documentElement;
    const syncPreferences = event => {
      const nextHighContrast = event.detail?.contrast === 'high';
      setThemePreferences(current => ({
        highContrast: nextHighContrast,
        isDark: nextHighContrast || current.isDark,
      }));
    };
    window.addEventListener('cityon-accessibility-preferences-change', syncPreferences);

    if (root.dataset.contrast === 'high' || highContrast) {
      root.classList.add('dark');
      root.dataset.theme = 'dark';
      localStorage.setItem('CityOn-theme', 'dark');
      setThemePreferences(current => ({ ...current, highContrast: true, isDark: true }));
    } else {
      root.classList.toggle('dark', isDark);
      root.dataset.theme = isDark ? 'dark' : 'light';
      localStorage.setItem('CityOn-theme', isDark ? 'dark' : 'light');
    }

    return () => window.removeEventListener('cityon-accessibility-preferences-change', syncPreferences);
  }, [isDark, highContrast]);

  const toggleTheme = () => {
    if (highContrast || document.documentElement.dataset.contrast === 'high') return;
    setThemePreferences(current => ({ ...current, isDark: !current.isDark }));
  };

  const handleLogout = () => { logout(); nav('/'); setOpen(false); };

  const link = (to, label, mobile = false) => (
    <Link
      to={to}
      onClick={() => setOpen(false)}
      className={`${mobile ? 'flex min-h-11 items-center rounded-lg px-3 hover:bg-white/10' : ''} text-sm font-medium transition-colors ${
        pathname === to ? 'text-white' : 'text-blue-100 hover:text-white'
      }`}
      aria-current={pathname === to ? 'page' : undefined}
    >
      {label}
    </Link>
  );

  return (
    <nav aria-label="Navegação principal" className="bg-brand border-b border-blue-400/30 sticky top-0 z-50 shadow-lg shadow-blue-950/10 dark:border-blue-200/25">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex min-h-16 items-center justify-between gap-2">
          {/* Logo */}
          <Link to="/" className="flex shrink-0 items-center gap-2 font-extrabold text-white text-xl">
            <span className="block w-[clamp(5rem,calc(100vw-15rem),9rem)] overflow-hidden rounded-xl">
              <img src="/logointeira.png" alt="CityOn" className="block h-auto w-full object-contain" />
            </span>
          </Link>

        {/* Desktop links */}
        <div className="hidden md:flex items-center gap-6">
          {link('/', 'Início')}
          {link('/mapa', 'Mapa')}
          {link('/transparencia', 'Indicadores')}
          {isAdmin && link('/dashboard', 'Dashboard')}
          {isAdmin && link('/admin', 'Admin')}
        </div>

        {/* Auth – desktop */}
        <div className="hidden md:flex items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            disabled={highContrast}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-lg text-white transition-colors hover:bg-white/20"
            aria-label={highContrast ? 'Modo escuro obrigatório durante o alto contraste' : isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
            title={highContrast ? 'Desative o alto contraste para alterar o tema' : isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
          >
            <i aria-hidden="true" className={`fa-solid ${isDark ? 'fa-sun' : 'fa-moon'}`} />
          </button>
          {isLogged ? (
            <>
              <Link to="/registrar"
                className="bg-white text-brand rounded-xl px-4 py-2 text-sm font-semibold hover:bg-blue-50 transition-colors flex items-center gap-1.5">
                <i aria-hidden="true" className="fa-solid fa-plus" /> Reportar problema
              </Link>
              <Link to="/perfil"
                className="w-8 h-8 rounded-full bg-blue-950/30 text-white ring-1 ring-white/30 flex items-center justify-center text-sm font-bold uppercase"
                title={user?.nome}
                aria-label={`Abrir perfil de ${user?.nome || 'usuário'}`}>
                {user?.nome?.[0]}
              </Link>
              <button type="button" onClick={handleLogout}
                className="text-sm text-blue-100 hover:text-white transition-colors">
                Sair
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-sm font-medium text-blue-100 hover:text-white">Entrar</Link>
              <Link to="/cadastro" className="bg-white text-brand rounded-xl px-4 py-2 text-sm font-semibold hover:bg-blue-50 transition-colors">Cadastrar</Link>
            </>
          )}
        </div>

          {/* Mobile controls */}
          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={toggleTheme}
              disabled={highContrast}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-white/10 text-lg text-white"
              aria-label={
                highContrast
                  ? 'Modo escuro obrigatório durante o alto contraste'
                  : isDark
                    ? 'Ativar modo claro'
                    : 'Ativar modo escuro'
              }
              title={
                highContrast
                  ? 'Desative o alto contraste para alterar o tema'
                  : isDark
                    ? 'Ativar modo claro'
                    : 'Ativar modo escuro'
              }
            >
              <i aria-hidden="true" className={`fa-solid ${isDark ? 'fa-sun' : 'fa-moon'}`} />
            </button>

            {isLogged ? (
              <Link
                to="/perfil"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-950/30 text-sm font-bold uppercase text-white ring-1 ring-white/30"
                title={user?.nome}
                aria-label={`Abrir perfil de ${user?.nome || 'usuário'}`}
              >
                {user?.nome?.[0]}
              </Link>
            ) : (
              <Link
                to="/cadastro"
                className="rounded-xl bg-white px-3 py-2 text-sm font-semibold text-brand transition-colors hover:bg-blue-50"
              >
                Cadastrar
              </Link>
            )}

            <button
              type="button"
              onClick={() => setOpen(current => !current)}
              className="flex h-11 w-11 items-center justify-center rounded-lg text-xl text-white hover:bg-white/10"
              aria-label={open ? 'Fechar menu' : 'Abrir menu'}
              aria-expanded={open}
              aria-controls="mobile-navigation"
            >
              <i aria-hidden="true" className={`fa-solid ${open ? 'fa-xmark' : 'fa-bars'}`} />
            </button>
          </div>

        </div>
      </div>

      {/* Mobile menu */}
      {open && (
        <div id="mobile-navigation" className="flex flex-col gap-1 border-t border-white/15 bg-brand px-4 py-3 md:hidden">
          {link('/', 'Início', true)}
          {link('/mapa', 'Mapa', true)}
          {link('/transparencia', 'Indicadores da cidade', true)}
          {isAdmin && link('/dashboard', 'Dashboard', true)}
          {isAdmin && link('/admin', 'Admin', true)}
          {isLogged ? (
            <>
              {link('/registrar', <><i aria-hidden="true" className="fa-solid fa-plus mr-1.5" />Reportar problema</>, true)}
              <button
                type="button"
                onClick={handleLogout}
                className="flex min-h-11 items-center rounded-lg px-3 text-left text-sm font-medium text-blue-100 hover:bg-white/10 hover:text-white"
              >
                Sair
              </button>
            </>
          ) : (
            <>
              {link('/login', 'Entrar', true)}
            </>
          )}
        </div>
      )}
    </nav>
  );
}
