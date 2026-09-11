import { useEffect, useState } from 'react';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, ArcElement,
  PointElement, LineElement, Title, Tooltip, Legend, RadialLinearScale,
} from 'chart.js';
import { Bar, Pie, Line } from 'react-chartjs-2';
import api from '../services/api';
import StatCard from '../components/StatCard';
import Reveal from '../components/Reveal';

ChartJS.register(
  CategoryScale, LinearScale, BarElement, ArcElement,
  PointElement, LineElement, RadialLinearScale, Title, Tooltip, Legend
);

// Dados mock para quando usuário não é admin
const MOCK = {
  stats: { total: 124, pendentes: 38, urgentes: 12, analise: 27, resolvidos: 47, usuarios: 89 },
  graficos: {
    porCategoria: [
      { categoria: { nome: 'Buraco na Via',       icone: '\uf06c' }, dataValues: { total: 45 } },
      { categoria: { nome: 'Lixo Acumulado',      icone: '\uf2ed' }, dataValues: { total: 32 } },
      { categoria: { nome: 'Iluminação Pública',  icone: '\uf0eb' }, dataValues: { total: 20 } },
      { categoria: { nome: 'Enchente/Alagamento', icone: '\uf773' }, dataValues: { total: 18 } },
      { categoria: { nome: 'Vandalismo',          icone: '\uf6e3' }, dataValues: { total:  9 } },
    ],
    porStatus: [
      { status: { nome: 'Pendente',    cor: '#D97706' }, dataValues: { total: 38 } },
      { status: { nome: 'Urgente',     cor: '#DC2626' }, dataValues: { total: 12 } },
      { status: { nome: 'Em Analise',  cor: '#2563EB' }, dataValues: { total: 27 } },
      { status: { nome: 'Resolvido',   cor: '#059669' }, dataValues: { total: 47 } },
    ],
    porBairro: [
      { bairro: { nome: 'Centro' },        dataValues: { total: 22 } },
      { bairro: { nome: 'Pinheiros' },     dataValues: { total: 18 } },
      { bairro: { nome: 'Vila Madalena' }, dataValues: { total: 15 } },
      { bairro: { nome: 'Moema' },         dataValues: { total: 11 } },
      { bairro: { nome: 'Lapa' },          dataValues: { total:  9 } },
    ],
    tendencia: Array.from({ length: 7 }, (_, i) => {
      const d = new Date(); d.setDate(d.getDate() - (6 - i));
      return { data: d.toISOString().split('T')[0], total: Math.floor(Math.random() * 20 + 5) };
    }),
    porHora: Array.from({ length: 24 }, (_, h) => ({
      hora: h,
      total: Math.floor(Math.random() * 15 + (h >= 8 && h <= 18 ? 5 : 1)),
    })),
    categoriaStats: [
      { nome: 'Buraco na Via',      total: 45, resolvidas: 30, taxa_resolucao: 66.7 },
      { nome: 'Lixo Acumulado',     total: 32, resolvidas: 20, taxa_resolucao: 62.5 },
      { nome: 'Iluminação Pública', total: 20, resolvidas: 16, taxa_resolucao: 80.0 },
      { nome: 'Enchente',           total: 18, resolvidas:  5, taxa_resolucao: 27.8 },
      { nome: 'Vandalismo',         total:  9, resolvidas:  4, taxa_resolucao: 44.4 },
    ],
  },
};

const optBase = (extra = {}) => ({
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { display: false } },
  ...extra,
});

const fontAwesomePlugin = {
  id: 'fontAwesomeCategoryIcons',

  afterDraw(chart) {
    const { ctx, scales } = chart;
    const xAxis = scales.x;

    if (!xAxis) return;

    const icons = [
      '\uf018', // Buraco na Via - road
      '\uf2ed', // Lixo Acumulado - trash-can
      '\uf0eb', // Iluminação Pública - lightbulb
      '\uf773', // Enchente/Alagamento - water
      '\uf6e3', // Vandalismo - hammer
    ];

    icons.forEach((icon, index) => {
      const x = xAxis.getPixelForTick(index);
      const y = xAxis.bottom + 20;

      ctx.save();

      ctx.font = '900 14px "Font Awesome 6 Free"';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#475569';

      ctx.fillText(icon, x, y);

      ctx.restore();
    });
  },
};

export default function Dashboard() {
  const [stats,      setStats]      = useState(null);
  const [graficos,   setGraficos]   = useState(null);
  const [usandoMock, setUsandoMock] = useState(false);
  const [periodo,    setPeriodo]    = useState(7);

  useEffect(() => {
    Promise.all([
      api.get('/admin/stats'),
      api.get(`/admin/graficos?periodo=${periodo}`),
    ]).then(([s, g]) => {
      setStats(s.data);
      setGraficos(g.data);
    }).catch(() => {
      setStats(MOCK.stats);
      setGraficos(MOCK.graficos);
      setUsandoMock(true);
    });
  }, [periodo]);

  if (!stats || !graficos) return (
    <div className="flex items-center justify-center h-64">
      <i className="fa-solid fa-circle-notch fa-spin text-3xl text-brand" />
    </div>
  );

  const getTotal = (item) => Number(item.dataValues?.total ?? item.total ?? 0);

  // Dataset: barras por categoria
  const barCat = {
    labels: graficos.porCategoria.map(i => i.categoria?.nome ?? ''),
    datasets: [{
      label: 'Ocorrências',
      data: graficos.porCategoria.map(getTotal),
      backgroundColor: '#3B82F6',
      borderRadius: 6,
    }],
  };

  // Dataset: pizza por status
  const pieStatus = {
    labels: graficos.porStatus.map(i => i.status?.nome ?? ''),
    datasets: [{
      data: graficos.porStatus.map(getTotal),
      backgroundColor: graficos.porStatus.map(i => i.status?.cor ?? '#9CA3AF'),
      borderWidth: 2,
      borderColor: '#fff',
    }],
  };

  // Dataset: linha de tendência
  const lineData = {
    labels: graficos.tendencia.map(i => i.data?.slice(5) ?? ''),
    datasets: [{
      label: 'Novas ocorrências',
      data: graficos.tendencia.map(i => i.total),
      borderColor: '#3B82F6',
      backgroundColor: 'rgba(59,130,246,.15)',
      fill: true, tension: 0.4, pointRadius: 4,
    }],
  };

  // Dataset: barras top bairros
  const barBairros = {
    labels: graficos.porBairro.map(i => i.bairro?.nome ?? 'N/A'),
    datasets: [{
      label: 'Ocorrências',
      data: graficos.porBairro.map(getTotal),
      backgroundColor: '#10B981',
      borderRadius: 6,
    }],
  };

  // Dataset: heatmap por hora (barras)
  const barHora = {
    labels: (graficos.porHora ?? []).map(h => `${h.hora}h`),
    datasets: [{
      label: 'Ocorrências',
      data: (graficos.porHora ?? []).map(h => h.total),
      backgroundColor: (graficos.porHora ?? []).map(h =>
        h.hora >= 6 && h.hora <= 18 ? '#6366F1' : '#C7D2FE'
      ),
      borderRadius: 4,
    }],
  };

  // Dataset: taxa de resolução por categoria
  const taxaData = {
    labels: (graficos.categoriaStats ?? []).map(c => c.nome),
    datasets: [{
      label: 'Taxa de resolução (%)',
      data: (graficos.categoriaStats ?? []).map(c => c.taxa_resolucao ?? 0),
      backgroundColor: (graficos.categoriaStats ?? []).map(c =>
        c.taxa_resolucao >= 70 ? '#10B981'
        : c.taxa_resolucao >= 40 ? '#F59E0B'
        : '#EF4444'
      ),
      borderRadius: 6,
    }],
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">

      {/* Cabeçalho */}
      <div className="flex items-center justify-between mb-8 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">Visão geral das ocorrências registradas</p>
        </div>
        <div className="flex items-center gap-3">
          {usandoMock && (
            <span className="text-xs bg-amber-50 text-amber-700 px-3 py-1 rounded-full ring-1 ring-inset ring-amber-200">
              dados de demonstração
            </span>
          )}
          <select className="input w-40 text-sm py-1.5"
            value={periodo} onChange={e => setPeriodo(Number(e.target.value))}>
            <option value={7}>Últimos 7 dias</option>
            <option value={15}>Últimos 15 dias</option>
            <option value={30}>Últimos 30 dias</option>
          </select>
        </div>
      </div>

      {/* StatCards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
        <Reveal><StatCard label="Total" value={stats.total} icon={<i className="fa-solid fa-clipboard-list" />} color="blue" /></Reveal>
        <Reveal delay={60}><StatCard label="Pendentes" value={stats.pendentes} icon={<i className="fa-solid fa-hourglass-half" />} color="amber" /></Reveal>
        <Reveal delay={120}><StatCard label="Urgentes" value={stats.urgentes} icon={<i className="fa-solid fa-triangle-exclamation" />} color="red" /></Reveal>
        <Reveal delay={180}><StatCard label="Em Análise" value={stats.analise} icon={<i className="fa-solid fa-magnifying-glass" />} color="blue" /></Reveal>
        <Reveal delay={240}><StatCard label="Resolvidos" value={stats.resolvidos} icon={<i className="fa-solid fa-circle-check" />} color="emerald" /></Reveal>
        <Reveal delay={300}><StatCard label="Cidadãos" value={stats.usuarios} icon={<i className="fa-solid fa-users" />} color="slate" /></Reveal>
      </div>

      {/* Linha 1: tipos + status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <div className="card">
          <h3 className="font-semibold text-slate-800 mb-4">Ocorrências por tipo</h3>
          <div className="h-56">
          <Bar data={barCat} plugins={[fontAwesomePlugin]} options={optBase({
            scales: {
              x: {
                grid: { display: false },
                ticks: {
                  font: {
                    family: 'Font Awesome 6 Free, sans-serif',
                    size: 11,
                    weight: '900',
                  },
                },
              },
              y: {
                grid: { color: '#F3F4F6' },
                beginAtZero: true,
              },
            },
          })} />
          </div>
        </div>
        <div className="card">
          <h3 className="font-semibold text-slate-800 mb-4">Distribuição por status</h3>
          <div className="h-56 flex justify-center">
            <Pie data={pieStatus} options={{
              responsive: true, maintainAspectRatio: false,
              plugins: { legend: { position: 'right', labels: { font: { size: 12 } } } },
            }} />
          </div>
        </div>
      </div>

      {/* Linha 2: tendência + bairros */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <div className="card">
          <h3 className="font-semibold text-slate-800 mb-4">
            Tendência ({periodo} dias)
          </h3>
          <div className="h-56">
            <Line data={lineData} options={optBase({
              plugins: { legend: { display: false } },
              scales: {
                x: { grid: { display: false } },
                y: { grid: { color: '#F3F4F6' }, beginAtZero: true },
              },
            })} />
          </div>
        </div>
        <div className="card">
          <h3 className="font-semibold text-slate-800 mb-4">Top bairros</h3>
          <div className="h-56">
            <Bar data={barBairros} options={optBase({
              indexAxis: 'y',
              scales: {
                x: { grid: { color: '#F3F4F6' }, beginAtZero: true },
                y: { grid: { display: false }, ticks: { font: { size: 11 } } },
              },
            })} />
          </div>
        </div>
      </div>

      {/* Linha 3: heatmap por hora + taxa resolução */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-semibold text-slate-800 mb-1">Ocorrências por hora do dia</h3>
          <p className="text-xs text-slate-400 mb-4">
            <span className="inline-block w-3 h-3 rounded bg-indigo-500 mr-1" />Horário diurno
            <span className="inline-block w-3 h-3 rounded bg-indigo-200 mx-1 ml-3" />Noturno
          </p>
          <div className="h-52">
            <Bar data={barHora} options={optBase({
              scales: {
                x: { grid: { display: false }, ticks: { font: { size: 10 }, maxRotation: 0 } },
                y: { grid: { color: '#F3F4F6' }, beginAtZero: true },
              },
            })} />
          </div>
        </div>

        <div className="card">
          <h3 className="font-semibold text-slate-800 mb-1">Taxa de resolução por categoria</h3>
          <p className="text-xs text-slate-400 mb-4">
            <span className="text-emerald-600">■</span> ≥70%
            <span className="text-amber-500 ml-2">■</span> 40–69%
            <span className="text-red-500 ml-2">■</span> &lt;40%
          </p>
          <div className="h-52">
            <Bar data={barCat} plugins={[fontAwesomePlugin]} options={optBase({
              scales: {
                x: { grid: { display: false }, ticks: { font: { size: 11 } } },
                y: { grid: { color: '#F3F4F6' }, beginAtZero: true, max: 100,
                  ticks: { callback: v => `${v}%` } },
              },
            })} />
          </div>
        </div>
      </div>

      {/* Tabela de stats por categoria */}
      {graficos.categoriaStats?.length > 0 && (
        <div className="card mt-6 overflow-hidden p-0 dark:bg-slate-900">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-700">
            <h3 className="font-semibold text-slate-800 dark:text-white">Detalhamento por categoria</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  {['Categoria', 'Total', 'Resolvidas', 'Taxa de resolução'].map(h => (
                    <th key={h} className="text-left px-5 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {graficos.categoriaStats.map((c, i) => (
                  <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">{c.nome || 'Sem categoria'}</td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-300">{c.total}</td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-300">{c.resolvidas}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-slate-200 dark:bg-slate-700 rounded-full h-2">
                          <div className="h-2 rounded-full transition-all"
                            style={{
                              width: `${c.taxa_resolucao ?? 0}%`,
                              backgroundColor: c.taxa_resolucao >= 70 ? '#10B981'
                                : c.taxa_resolucao >= 40 ? '#F59E0B' : '#EF4444',
                            }} />
                        </div>
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-300 w-12 text-right">
                          {c.taxa_resolucao ?? 0}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}