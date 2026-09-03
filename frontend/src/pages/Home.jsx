import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import OcorrenciaCard from '../components/OcorrenciaCard';
import StatCard from '../components/StatCard';

export default function Home() {
  const [recentes, setRecentes] = useState([]);
  const [stats, setStats]       = useState(null);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/ocorrencias?limit=6'),
      api.get('/ocorrencias/stats').catch(() => null),
    ]).then(([oRes, sRes]) => {
      setRecentes(oRes.data.dados ?? []);
      if (sRes) setStats(sRes.data);
    }).finally(() => setLoading(false));
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="bg-gradient-to-br from-blue-800 via-brand to-blue-500 dark:from-brand-dm dark:via-brand-dm dark:to-brand-dm text-white py-20 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-4xl md:text-5xl font-extrabold mb-4 leading-tight">
            Sua voz transforma<br />a cidade
          </h1>
          <p className="text-blue-50/90 text-lg mb-8 max-w-xl mx-auto">
            Reporte problemas urbanos, acompanhe o andamento e ajude a construir uma cidade melhor para todos.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link to="/registrar" className="bg-white text-brand font-bold px-6 py-3 rounded-xl hover:bg-blue-50 transition-colors">
              + Reportar problema
            </Link>
            <Link to="/mapa" className="border border-white text-white font-semibold px-6 py-3 rounded-xl hover:bg-white/10 transition-colors">
              Ver no mapa
            </Link>
          </div>
        </div>
      </section>

      {/* Stats */}
      {stats && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 -mt-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard label="Total reportados"  value={stats.total}      icon={<i className="fa-solid fa-clipboard-list" />} color="blue" />
            <StatCard label="Pendentes"          value={stats.pendentes}  icon={<i className="fa-solid fa-hourglass-half" />} color="yellow" />
            <StatCard label="Urgentes"           value={stats.urgentes}   icon={<i className="fa-solid fa-triangle-exclamation" />} color="red" />
            <StatCard label="Resolvidos"         value={stats.resolvidos} icon={<i className="fa-solid fa-circle-check" />} color="green" />
          </div>
        </section>
      )}

      {/* Recentes */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-slate-900">Problemas recentes</h2>
          <Link to="/mapa" className="text-sm text-brand font-medium hover:underline">Ver todos →</Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
      </section>

      {/* CTA */}
      <section className="bg-slate-900 text-white py-16 px-4 text-center">
        <h2 className="text-2xl font-bold mb-3">Pronto para fazer a diferença?</h2>
        <p className="text-slate-400 mb-6">Cadastre-se gratuitamente e comece a reportar problemas na sua região.</p>
        <Link to="/cadastro" className="bg-brand text-white font-bold px-8 py-3 rounded-xl hover:bg-brand-light transition-colors">
          Criar conta grátis
        </Link>
      </section>
    </div>
  );
}
