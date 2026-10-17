import { useEffect, useRef, useState } from 'react';
import LibrasSupport from './LibrasSupport';

const STORAGE_KEY = 'CityOn-accessibility';
const DEFAULTS = { fontScale: '100', contrast: 'normal', reducedMotion: false };

function readPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      fontScale: ['100', '110', '125', '150'].includes(saved.fontScale) ? saved.fontScale : DEFAULTS.fontScale,
      contrast: ['normal', 'high', 'reduced'].includes(saved.contrast) ? saved.contrast : DEFAULTS.contrast,
      reducedMotion: Boolean(saved.reducedMotion),
    };
  } catch {
    return DEFAULTS;
  }
}

export default function AccessibilityPanel() {
  const [open, setOpen] = useState(false);
  const [preferences, setPreferences] = useState(readPreferences);
  const [announcement, setAnnouncement] = useState('');
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.fontScale = preferences.fontScale;
    root.dataset.contrast = preferences.contrast;
    root.dataset.motion = preferences.reducedMotion ? 'reduced' : 'full';
    if (preferences.contrast === 'high') {
      root.classList.add('dark');
      root.dataset.theme = 'dark';
      try {
        localStorage.setItem('CityOn-theme', 'dark');
      } catch {
        setAnnouncement('O alto contraste foi aplicado, mas a preferência de tema não pôde ser salva para a próxima visita.');
      }
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      setAnnouncement('As preferências foram aplicadas nesta página, mas não puderam ser salvas para a próxima visita.');
    }
    window.dispatchEvent(new CustomEvent('cityon-accessibility-preferences-change', {
      detail: preferences,
    }));
  }, [preferences]);

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      panelRef.current?.focus();
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      triggerRef.current?.focus();
    }
  }, [open]);

  const update = (key, value) => {
    setPreferences(current => ({ ...current, [key]: value }));
    const messages = {
      fontScale: `Tamanho do texto ajustado para ${value} por cento.`,
      contrast: value === 'high'
        ? 'Alto contraste ativado. O modo escuro também foi ativado.'
        : `Contraste alterado para ${value === 'reduced' ? 'contraste suave' : 'padrão'}.`,
      reducedMotion: `Redução de movimento ${value ? 'ativada' : 'desativada'}.`,
    };
    setAnnouncement(messages[key]);
  };

  const closePanel = () => setOpen(false);

  return (
    <div className="accessibility-control">
      <button
        type="button"
        className="accessibility-trigger"
        aria-label={open ? 'Fechar opções de acessibilidade e Libras' : 'Abrir opções de acessibilidade e Libras'}
        aria-expanded={open}
        aria-controls={open ? 'accessibility-panel' : undefined}
        onClick={() => setOpen(current => !current)}
        ref={triggerRef}
      >
        <i className="fa-solid fa-universal-access" aria-hidden="true" />
        <span>Acessibilidade e Libras</span>
      </button>
      <section ref={panelRef} id="accessibility-panel" className="accessibility-panel" role="region" aria-label="Opções de acessibilidade" aria-labelledby="accessibility-title" tabIndex="-1" hidden={!open} onKeyDown={event => {
          if (event.key === 'Escape') {
            closePanel();
          }
        }}>
          <div className="flex items-center justify-between gap-3">
            <h2 id="accessibility-title" className="font-semibold">Opções de acessibilidade</h2>
            <button type="button" className="accessibility-close" onClick={closePanel} aria-label="Fechar opções de acessibilidade">
              <i className="fa-solid fa-xmark" aria-hidden="true" />
            </button>
          </div>
          <LibrasSupport />
          <label className="accessibility-label" htmlFor="font-scale">Tamanho do texto</label>
          <select id="font-scale" className="input" value={preferences.fontScale} onChange={event => update('fontScale', event.target.value)}>
            <option value="100">Padrão (100%)</option>
            <option value="110">Maior (110%)</option>
            <option value="125">Grande (125%)</option>
            <option value="150">Muito grande (150%)</option>
          </select>
          <label className="accessibility-label" htmlFor="contrast-mode">Contraste</label>
          <select id="contrast-mode" className="input" value={preferences.contrast} onChange={event => update('contrast', event.target.value)}>
            <option value="normal">Padrão</option>
            <option value="high">Alto contraste</option>
            <option value="reduced">Contraste suave</option>
          </select>
          <label className="accessibility-check">
            <input type="checkbox" checked={preferences.reducedMotion} onChange={event => update('reducedMotion', event.target.checked)} />
            <span>Reduzir animações e movimento</span>
          </label>
          <button type="button" className="accessibility-reset" onClick={() => {
            setPreferences(DEFAULTS);
            setAnnouncement('Preferências de acessibilidade restauradas ao padrão.');
          }}>
            Restaurar padrão
          </button>
        </section>
      <p className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</p>
    </div>
  );
}
