import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import StatCard from '../components/StatCard';
import Reveal from '../components/Reveal';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    api.get('/ocorrencias/stats')
      .then(resposta => setStats(resposta.data))
      .catch(() => setErro('Não foi possível carregar os dados da cidade agora.'));
  }, []);

  if (!stats && !erro) return (
    <div role="status" aria-live="polite" className="flex h-64 items-center justify-center gap-3 text-slate-700">
      <i aria-hidden="true" className="fa-solid fa-circle-notch fa-spin text-3xl text-brand" />
      Carregando dados da cidade…
    </div>
  );

  const taxaResolucao = stats?.total
    ? Math.round((stats.resolvidos / stats.total) * 100)
    : 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="mb-8 text-center">
        <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-brand">Transparência</p>
        <h1 className="text-2xl font-bold text-slate-900">Dados de Sorocaba</h1>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-500">
          Acompanhe, de forma simples, o andamento dos problemas reportados pela comunidade.
        </p>
      </div>

      {erro ? (
        <div role="alert" aria-live="assertive" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center text-sm text-red-700">
          {erro}
        </div>
      ) : (
        <>
          <section aria-label="Resumo das ocorrências da cidade" className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Reveal><StatCard label="Reportados" value={stats.total} icon={<i className="fa-solid fa-clipboard-list" />} color="blue" /></Reveal>
            <Reveal delay={70}><StatCard label="Pendentes" value={stats.pendentes} icon={<i className="fa-solid fa-hourglass-half" />} color="amber" /></Reveal>
            <Reveal delay={140}><StatCard label="Urgentes" value={stats.urgentes} icon={<i className="fa-solid fa-triangle-exclamation" />} color="red" /></Reveal>
            <Reveal delay={210}><StatCard label="Resolvidos" value={stats.resolvidos} icon={<i className="fa-solid fa-circle-check" />} color="emerald" /></Reveal>
          </section>

          <Reveal delay={280}>
            <section className="card mt-6 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-xl text-emerald-600">
                <i className="fa-solid fa-chart-line" />
              </div>
              <h2 className="font-semibold text-slate-900">{taxaResolucao}% das ocorrências foram resolvidas</h2>
              <p className="mt-2 text-sm text-slate-500">
                Cada relato ajuda a cidade a identificar prioridades e acompanhar melhorias.
              </p>
            </section>
          </Reveal>
        </>
      )}

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/mapa" className="btn-outline"><i className="fa-solid fa-map mr-1.5" />Ver ocorrências no mapa</Link>
        <Link to="/registrar" className="btn-primary"><i className="fa-solid fa-plus mr-1.5" />Reportar um problema</Link>
      </div>
    </div>
  );
}
