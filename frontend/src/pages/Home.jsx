import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import OcorrenciaCard from '../components/OcorrenciaCard';
import StatCard from '../components/StatCard';
import Reveal from '../components/Reveal';
import { useAuth } from '../contexts/AuthContext';

const SLIDES = [
  { eyebrow: 'Participação cidadã', title: <>Sua voz transforma<br />a cidade</>, text: 'Reporte problemas urbanos, acompanhe o andamento e ajude a construir uma cidade melhor para todos.', icon: 'fa-city' },
  { eyebrow: 'Acompanhe de perto', title: <>Informação que<br />gera mudança</>, text: 'Veja os registros da comunidade no mapa e acompanhe cada atualização.', icon: 'fa-map-location-dot' },
  { eyebrow: 'Cidade em movimento', title: <>Pequenas ações,<br />grandes impactos</>, text: 'Uma plataforma simples para cuidar dos lugares que todos compartilham.', icon: 'fa-people-group' },
];

export default function Home() {
  const [recentes, setRecentes] = useState([]);
  const [stats, setStats]       = useState(null);
  const [loading, setLoading]   = useState(true);
  const [slide, setSlide] = useState(0);
  const [pausado, setPausado] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(() => (
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    document.documentElement.dataset.motion === 'reduced'
  ));
  const { isLogged } = useAuth();

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const root = document.documentElement;
    const updatePreference = () => {
      setReduceMotion(mediaQuery.matches || root.dataset.motion === 'reduced');
    };
    const observer = new MutationObserver(updatePreference);
    observer.observe(root, { attributes: true, attributeFilter: ['data-motion'] });
    if (mediaQuery.addEventListener) mediaQuery.addEventListener('change', updatePreference);
    else mediaQuery.addListener(updatePreference);
    updatePreference();

    return () => {
      observer.disconnect();
      if (mediaQuery.removeEventListener) mediaQuery.removeEventListener('change', updatePreference);
      else mediaQuery.removeListener(updatePreference);
    };
  }, []);

  useEffect(() => {
    Promise.all([
      api.get('/ocorrencias?limit=6'),
      api.get('/ocorrencias/stats').catch(() => null),
    ]).then(([oRes, sRes]) => {
      setRecentes(oRes.data.dados ?? []);
      if (sRes) setStats(sRes.data);
    }).finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    if (pausado || reduceMotion) return undefined;
    const timer = setInterval(() => setSlide(s => (s + 1) % SLIDES.length), 10000);
    return () => clearInterval(timer);
  }, [pausado, reduceMotion]);

  const current = SLIDES[slide];

  return (
    <div>
      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-brand text-white px-4 py-20 md:py-24" aria-label="Apresentação do CityOn">
        <div className="absolute -right-20 -top-20 h-80 w-80 rounded-full bg-white/10" /><div className="absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-blue-300/15" />
        <div className="max-w-5xl mx-auto text-center relative min-h-67.5 flex flex-col justify-center">
          <div className="min-h-64 md:min-h-60" aria-live="polite" aria-atomic="true">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[.2em] text-blue-100">{current.eyebrow}</p>
          <i className={`fa-solid ${current.icon} absolute right-4 top-8 hidden text-7xl text-white/15 md:block`} />
          <h1 className={`text-3xl md:text-5xl font-bold mb-5 leading-tight ${reduceMotion ? '' : 'animate-fade-up'}`}>{current.title}</h1>
          <p className={`text-blue-50/90 text-lg mb-8 max-w-xl mx-auto ${reduceMotion ? '' : 'animate-fade-up'}`}>{current.text}</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link to="/registrar" className="bg-white text-brand font-bold px-6 py-3 rounded-xl hover:bg-blue-50 transition-colors">
              + Reportar problema
            </Link>
            <Link to="/mapa" className="border border-white text-white font-semibold px-6 py-3 rounded-xl hover:bg-white/10 transition-colors">
              Ver no mapa
            </Link>
          </div>
          <div className="mt-8 flex justify-center gap-2" role="group" aria-label="Navegação da apresentação">{SLIDES.map((item, index) => <button type="button" key={item.icon} onClick={() => setSlide(index)} aria-label={`Mostrar slide ${index + 1}`} aria-pressed={slide === index} className={`h-3 min-w-3 rounded-full transition-all ${slide === index ? 'w-7 bg-white' : 'w-3 bg-white/70 hover:bg-white'}`} />)}</div>
          <button type="button" onClick={() => setPausado(value => !value)} aria-pressed={pausado} className="mt-3 text-sm text-white underline underline-offset-2 pointer-coarse:">{pausado ? 'Retomar apresentação automática' : 'Pausar apresentação automática'}</button>
          <button type="button" onClick={() => setSlide(s => (s + SLIDES.length - 1) % SLIDES.length)} aria-label="Slide anterior" className="absolute left-0 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/10 p-3 text-lg hover:bg-white/20 sm:block"><i aria-hidden="true" className="fa-solid fa-chevron-left" /></button><button type="button" onClick={() => setSlide(s => (s + 1) % SLIDES.length)} aria-label="Próximo slide" className="absolute right-0 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/10 p-3 text-lg hover:bg-white/20 sm:block"><i aria-hidden="true" className="fa-solid fa-chevron-right" /></button>
        </div>
      </section>

      {/* Stats */}
      {stats && (
        <section className="relative -top-3 z-10 max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Reveal><StatCard label="Total reportados" value={stats.total} icon={<i className="fa-solid fa-clipboard-list" />} color="blue" /></Reveal><Reveal delay={80}><StatCard label="Pendentes" value={stats.pendentes} icon={<i className="fa-solid fa-hourglass-half" />} color="yellow" /></Reveal><Reveal delay={160}><StatCard label="Urgentes" value={stats.urgentes} icon={<i className="fa-solid fa-triangle-exclamation" />} color="red" /></Reveal><Reveal delay={240}><StatCard label="Resolvidos" value={stats.resolvidos} icon={<i className="fa-solid fa-circle-check" />} color="green" /></Reveal>
          </div>
        </section>
      )}

      {/* Recentes */}
      <Reveal className="max-w-7xl mx-auto px-4 sm:px-6 py-12"><section>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-slate-900">Problemas recentes</h2>
          <Link to="/mapa" className="text-sm text-brand font-medium hover:underline">Ver todos →</Link>
        </div>

        {loading ? (
          <div role="status" aria-live="polite" aria-label="Carregando ocorrências recentes" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="card animate-pulse h-48 bg-slate-100" />
            ))}
          </div>
        ) : recentes.length === 0 ? (
          <div className="text-center py-16 text-slate-400">
            <i className="fa-regular fa-folder-open text-5xl text-slate-300 mb-3 block" />
            <p>Nenhuma ocorrência registrada ainda.</p>
            <Link to="/registrar" className="btn-primary mt-4 inline-block">Seja o primeiro a reportar</Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentes.map((o) => <OcorrenciaCard key={o.id} o={o} />)}
          </div>
        )}
      </section></Reveal>

      {/* CTA */}
      {!isLogged && <Reveal><section className="mx-4 my-10 rounded-2xl border-2 border-brand/30 bg-white px-5 py-12 text-center shadow-card transition-colors dark:border-blue-400/40 dark:bg-slate-900 sm:mx-6 sm:px-8">
        <h2 className="mb-3 text-2xl font-bold text-slate-900 dark:text-white">Pronto para fazer a diferença?</h2>
        <p className="mb-6 text-slate-500 dark:text-slate-300">Cadastre-se gratuitamente e comece a reportar problemas na sua região.</p>
        <Link to="/cadastro" className="inline-block rounded-xl border-2 border-brand bg-brand px-8 py-3 font-bold text-white transition-colors hover:border-brand-light hover:bg-brand-light">
          Criar conta grátis
        </Link>
      </section></Reveal>}
    </div>
  );
}
