import { useEffect, useState } from 'react';
import api from '../services/api';
import StatCard from '../components/StatCard';

const numberFormat = new Intl.NumberFormat('pt-BR');
const dateFormat = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: '2-digit', timeZone: 'UTC' });

function formatMonth(value) {
  if (!value) return '—';
  return dateFormat.format(new Date(`${String(value).slice(0, 10)}T00:00:00.000Z`)).replace('.', '');
}

function changeText(current, previous) {
  const now = Number(current || 0);
  const before = Number(previous || 0);
  if (before === 0) return now === 0 ? 'Sem variação nos períodos' : 'Sem base no período anterior';
  const change = Math.round(((now - before) / before) * 1000) / 10;
  return `${Math.abs(change).toLocaleString('pt-BR')}% ${change > 0 ? 'a mais' : change < 0 ? 'a menos' : 'sem variação'} que no período anterior`;
}

function Panel({ title, description, children }) {
  return <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-6">
    <h2 className="text-lg font-bold text-slate-900 dark:text-white sm:text-xl">{title}</h2>
    {description && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>}
    <div className="mt-4">{children}</div>
  </section>;
}

function EvolutionChart({ items }) {
  const max = Math.max(1, ...items.flatMap(item => [Number(item.registradas || 0), Number(item.resolvidas || 0)]));
  const ticks = Math.min(5, max);
  const left = 52;
  const right = 990;
  const top = 18;
  const bottom = 225;
  const slot = (right - left) / Math.max(items.length, 1);
  const barWidth = Math.min(24, slot * .3);
  if (!items.length) return <p className="py-12 text-center text-sm text-slate-500">Ainda não há dados para exibir.</p>;

  return <div>
    <div className="mb-4 flex flex-wrap gap-5 text-sm text-slate-600 dark:text-slate-300">
      <span className="flex items-center gap-2"><i className="h-3 w-3 rounded-full bg-blue-600" />Registradas</span>
      <span className="flex items-center gap-2"><i className="h-3 w-3 rounded-full bg-emerald-500" />Resolvidas</span>
    </div>
    <svg viewBox="0 0 1000 270" className="h-[260px] w-full" role="img" aria-label="Ocorrências registradas e resolvidas por mês">
      <text transform="translate(14 130) rotate(-90)" textAnchor="middle" className="fill-slate-500 dark:fill-slate-400" fontSize="12">Quantidade</text>
      {Array.from({ length: ticks + 1 }, (_, index) => {
        const y = bottom - ((bottom - top) * index) / ticks;
        return <g key={index}><line x1={left} y1={y} x2={right} y2={y} className="stroke-slate-200 dark:stroke-slate-700" strokeWidth="1" strokeDasharray="4 5" /><text x={left - 10} y={y + 4} textAnchor="end" className="fill-slate-500 dark:fill-slate-400" fontSize="12">{Math.round((max * index) / ticks)}</text></g>;
      })}
      <line x1={left} y1={bottom} x2={right} y2={bottom} className="stroke-slate-400 dark:stroke-slate-600" />
      {items.map((item, index) => {
        const center = left + slot * (index + .5);
        const registered = Number(item.registradas || 0);
        const resolved = Number(item.resolvidas || 0);
        const registeredHeight = (registered / max) * (bottom - top);
        const resolvedHeight = (resolved / max) * (bottom - top);
        return <g key={item.mes}>
          <title>{`${formatMonth(item.mes)}: ${registered} registradas, ${resolved} resolvidas`}</title>
          {registered > 0 && <rect x={center - barWidth - 1} y={bottom - registeredHeight} width={barWidth} height={registeredHeight} rx="4" className="fill-blue-600" />}
          {resolved > 0 && <rect x={center + 1} y={bottom - resolvedHeight} width={barWidth} height={resolvedHeight} rx="4" className="fill-emerald-500" />}
          {(index % 2 === 0 || index === items.length - 1) && <text x={center} y={bottom + 23} textAnchor="middle" className="fill-slate-500 dark:fill-slate-400" fontSize="12">{formatMonth(item.mes)}</text>}
        </g>;
      })}
    </svg>
  </div>;
}

function BarChart({ items, empty = 'Ainda não há dados para exibir.' }) {
  if (!items.length) return <p className="py-10 text-center text-sm text-slate-500">{empty}</p>;
  const max = Math.max(1, ...items.map(item => Number(item.total || 0)));
  const ticks = Math.min(5, max);
  return <div role="img" aria-label="Gráfico de barras com dados agregados">
    <ul className="space-y-2.5">
      {items.map(item => {
        const value = Number(item.total || 0);
        const width = (value / max) * 84;
        return <li key={item.nome} className="grid grid-cols-[minmax(90px,32%)_1fr] items-center gap-3 text-sm">
          <span className="truncate text-right text-slate-600 dark:text-slate-300" title={item.nome}>{item.nome}</span>
          <div className="relative h-8 border-l border-slate-300 dark:border-slate-600">
            {Array.from({ length: ticks + 1 }, (_, index) => <span key={index} className={`pointer-events-none absolute inset-y-0 border-l border-dashed border-slate-200 dark:border-slate-700 ${index ? '' : 'hidden'}`} style={{ left: `${(index / ticks) * 84}%` }} />)}
            {value > 0 && <div className="absolute left-0 top-1/2 h-5 -translate-y-1/2 rounded-r bg-blue-600" style={{ width: `${width}%` }} />}
            <strong className="absolute top-1/2 -translate-y-1/2 text-slate-800 dark:text-slate-100" style={{ left: `${Math.min(90, width + 1)}%` }}>{numberFormat.format(value)}</strong>
          </div>
        </li>;
      })}
    </ul>
    <div className="mt-1 grid grid-cols-[minmax(90px,32%)_1fr] gap-3 text-[11px] text-slate-500"><span /><div className="relative h-5 border-t border-slate-300 dark:border-slate-600">{Array.from({ length: ticks + 1 }, (_, index) => <span key={index} className="absolute top-1 -translate-x-1/2" style={{ left: `${(index / ticks) * 84}%` }}>{numberFormat.format(Math.round((max * index) / ticks))}</span>)}</div></div>
  </div>;
}

export default function PublicDashboard() {
  const [data, setData] = useState(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [atualizacao, setAtualizacao] = useState(0);

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    setErro('');
    api.get('/ocorrencias/dashboard-publico')
      .then(response => { if (ativo) setData(response.data); })
      .catch(() => { if (ativo) setErro('Não foi possível carregar os indicadores públicos. Tente novamente.'); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [atualizacao]);

  if (carregando && !data) return <div role="status" className="mx-auto flex min-h-64 max-w-7xl items-center justify-center gap-3 px-4 text-slate-600"><i className="fa-solid fa-circle-notch fa-spin text-brand" />Carregando indicadores da cidade…</div>;

  const comparison = data?.comparacao;
  return <div className="mx-auto max-w-7xl space-y-5 px-4 py-8 sm:px-6">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="mb-2 text-xs font-bold uppercase tracking-[.2em] text-brand">Transparência pública</p><h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">Indicadores da cidade</h1><p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-300">Acompanhe a evolução das ocorrências e os principais temas registrados em Sorocaba.</p></div>
      {data && <div className="text-xs text-slate-500">Dados atualizados em {new Date(data.atualizadoEm).toLocaleString('pt-BR')}</div>}
    </header>

    {erro && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{erro}<button type="button" onClick={() => setAtualizacao(value => value + 1)} className="ml-2 font-semibold underline">Tentar novamente</button></div>}
    {data && <>
      <p className="text-xs text-slate-500">Evolução e distribuições: últimos 12 meses até hoje. O mês atual está incompleto.</p>
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2" aria-label="Comparação com os 12 meses anteriores">
        <StatCard label="Ocorrências registradas" value={numberFormat.format(comparison.registradas_atual)} icon={<i className="fa-solid fa-clipboard-list" />} color="blue" detail={`${changeText(comparison.registradas_atual, comparison.registradas_anterior)} · período anterior: ${numberFormat.format(comparison.registradas_anterior)}`} />
        <StatCard label="Ocorrências resolvidas" value={numberFormat.format(comparison.resolvidas_atual)} icon={<i className="fa-solid fa-circle-check" />} color="green" detail={`${changeText(comparison.resolvidas_atual, comparison.resolvidas_anterior)} · período anterior: ${numberFormat.format(comparison.resolvidas_anterior)}`} />
      </section>
      <Panel title="Registros e resoluções ao longo do tempo" description="Ocorrências registradas e concluídas por mês."><EvolutionChart items={data.evolucao || []} /></Panel>
      <section className="grid gap-4 lg:grid-cols-2">
        <Panel title="Ocorrências por categoria" description="Distribuição das ocorrências registradas nos últimos 12 meses."><BarChart items={data.categorias || []} /></Panel>
        <Panel title="Ocorrências por bairro" description="Bairros com menos de 5 ocorrências são agrupados em “Outros bairros”."><BarChart items={data.bairros || []} /></Panel>
      </section>
      <p className="text-xs text-slate-500">Este painel apresenta apenas informações agregadas; não exibe relatos, endereços, fotos ou dados de usuários.</p>
    </>}
  </div>;
}
