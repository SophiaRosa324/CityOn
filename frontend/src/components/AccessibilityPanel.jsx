import { useEffect, useRef, useState } from 'react';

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
  const triggerRef = useRef(null);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.fontScale = preferences.fontScale;
    root.dataset.contrast = preferences.contrast;
    root.dataset.motion = preferences.reducedMotion ? 'reduced' : 'full';
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  }, [preferences]);

  const update = (key, value) => setPreferences(current => ({ ...current, [key]: value }));

  return (
    <div className="accessibility-control">
      <button
        type="button"
        className="accessibility-trigger"
        aria-expanded={open}
        aria-controls={open ? 'accessibility-panel' : undefined}
        onClick={() => setOpen(current => !current)}
        ref={triggerRef}
      >
        <i className="fa-solid fa-universal-access" aria-hidden="true" />
        <span>Acessibilidade</span>
      </button>
      {open && (
        <section id="accessibility-panel" className="accessibility-panel" aria-labelledby="accessibility-title" onKeyDown={event => {
          if (event.key === 'Escape') {
            setOpen(false);
            triggerRef.current?.focus();
          }
        }}>
          <div className="flex items-center justify-between gap-3">
            <h2 id="accessibility-title" className="font-semibold">Acessibilidade</h2>
            <button type="button" className="accessibility-close" onClick={() => setOpen(false)} aria-label="Fechar painel de acessibilidade">
              <i className="fa-solid fa-xmark" aria-hidden="true" />
            </button>
          </div>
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
          <button type="button" className="accessibility-reset" onClick={() => setPreferences(DEFAULTS)}>
            Restaurar padrão
          </button>
        </section>
      )}
    </div>
  );
}
