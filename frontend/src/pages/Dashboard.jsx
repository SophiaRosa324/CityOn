import { useEffect, useState } from 'react';
import ExcelJS from 'exceljs';
import { jsPDF } from 'jspdf';
import api from '../services/api';

const numberFormat = new Intl.NumberFormat('pt-BR');
const dateFormat = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });
const TABS = [
  { id: 'visao-geral', label: 'Visão geral', icon: 'fa-chart-pie' },
  { id: 'atendimento', label: 'Atendimento', icon: 'fa-headset' },
  { id: 'demanda', label: 'Demanda', icon: 'fa-arrow-trend-up' },
  { id: 'qualidade', label: 'Qualidade dos dados', icon: 'fa-database' },
];

function localIsoDate(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function initialPeriod() {
  const fim = localIsoDate(new Date());
  const inicio = new Date(`${fim}T00:00:00.000Z`);
  inicio.setUTCDate(inicio.getUTCDate() - 29);
  return { inicio: inicio.toISOString().slice(0, 10), fim };
}

function formatDate(value) {
  if (!value) return '—';
  return dateFormat.format(new Date(`${String(value).slice(0, 10)}T00:00:00.000Z`));
}

function formatAxisDate(value) {
  return formatDate(value).replace(/\/\d{4}$/, '');
}

function formatNumber(value) {
  return value == null ? '—' : numberFormat.format(value);
}

function formatDays(value) {
  if (value == null || Number.isNaN(Number(value))) return 'Indisponível';
  const totalMinutes = Math.max(0, Math.round(Number(value) * 24 * 60));
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  const parts = [];
  if (days) parts.push(`${days} ${days === 1 ? 'dia' : 'dias'}`);
  if (hours) parts.push(`${hours} ${hours === 1 ? 'hora' : 'horas'}`);
  if (minutes && !days) parts.push(`${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}`);
  return parts.length ? parts.join(' e ') : '0 minutos';
}

function formatPercent(value) {
  return value == null ? 'Indisponível' : `${value}%`;
}

function percentage(value, total) {
  return value == null || total == null ? 'Indisponível' : total ? `${Math.round((value / total) * 1000) / 10}%` : '0%';
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function chartSvg(title, values, valueKey = 'value', series = null) {
  const width = 1000;
  const height = 420;
  const seriesList = series || [{ key: valueKey, color: '#2563eb', label: '' }];
  const isTimeSeries = seriesList.length > 1 && values.some(item => item.data || item.label);
  const left = isTimeSeries ? 70 : 260;
  const right = 960;
  const top = 100;
  const bottom = 365;
  const max = Math.max(1, ...values.flatMap(item => seriesList.map(itemSeries => Number(item[itemSeries.key] || 0))));
  const ticks = 5;
  const grid = Array.from({ length: ticks + 1 }, (_, index) => {
    const label = Math.round((max * index) / ticks);
    if (isTimeSeries) {
      const y = bottom - ((bottom - top) * index) / ticks;
      return `<line x1="${left}" y1="${y}" x2="${right}" y2="${y}" stroke="#29405f" stroke-dasharray="5 5"/>
        <text x="${left - 12}" y="${y + 5}" text-anchor="end" font-family="Arial" font-size="15" fill="#cbd5e1">${label}</text>`;
    }
    const x = left + ((right - left) * index) / ticks;
    return `<line x1="${x}" y1="${top}" x2="${x}" y2="${bottom}" stroke="#29405f" stroke-dasharray="5 5"/>
      <text x="${x}" y="392" text-anchor="middle" font-family="Arial" font-size="14" fill="#cbd5e1">${label}</text>`;
  }).join('');
  const legend = seriesList.filter(item => item.label).map((item, index) =>
    `<circle cx="${40 + index * 170}" cy="72" r="7" fill="${item.color}"/><text x="${55 + index * 170}" y="77" font-family="Arial" font-size="15" fill="#cbd5e1">${item.label}</text>`
  ).join('');
  let marks = '';
  if (isTimeSeries) {
    const slot = (right - left) / Math.max(values.length, 1);
    const barWidth = Math.min(22, slot * .32);
    marks = values.map((item, index) => {
      const center = left + slot * (index + .5);
      const bars = seriesList.map((itemSeries, seriesIndex) => {
        const value = Number(item[itemSeries.key] || 0);
        const barHeight = (value / max) * (bottom - top);
        const x = center + (seriesIndex - (seriesList.length - 1) / 2) * (barWidth + 2) - barWidth / 2;
        return `<rect x="${x}" y="${bottom - barHeight}" width="${barWidth}" height="${barHeight}" rx="3" fill="${itemSeries.color}"/>`;
      }).join('');
      const step = Math.max(1, Math.ceil(values.length / 7));
      const label = index % step === 0 || index === values.length - 1
        ? `<text x="${center}" y="392" text-anchor="middle" font-family="Arial" font-size="13" fill="#cbd5e1">${String(item.label || '').replace(/\/\d{4}$/, '').replace(/[<>&'\"]/g, '')}</text>` : '';
      return `${bars}${label}`;
    }).join('');
  } else {
    const rowHeight = values.length ? Math.min(38, (bottom - top) / values.length) : 38;
    marks = values.map((item, index) => {
      const y = top + index * rowHeight;
      const label = String(item.label || '').replace(/[<>&'\"]/g, '');
      const bars = seriesList.map((itemSeries, seriesIndex) => {
        const value = Number(item[itemSeries.key] || 0);
        const barWidth = (value / max) * (right - left - 65);
        const barHeight = Math.max(7, rowHeight / seriesList.length - 4);
        const offset = seriesIndex * rowHeight / seriesList.length;
        return `<rect x="${left}" y="${y + offset + 2}" width="${barWidth}" height="${barHeight}" rx="4" fill="${itemSeries.color}"/>
          <text x="${Math.min(right - 4, left + barWidth + 9)}" y="${y + offset + barHeight + 1}" font-family="Arial" font-size="14" fill="#f1f5f9">${value}</text>`;
      }).join('');
      return `<text x="${left - 12}" y="${y + rowHeight * .68}" text-anchor="end" font-family="Arial" font-size="15" fill="#cbd5e1">${label.length > 25 ? `${label.slice(0, 24)}…` : label}</text>${bars}`;
    }).join('');
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="100%" height="100%" rx="18" fill="#0b172b"/><text x="30" y="42" font-family="Arial" font-size="25" font-weight="700" fill="#f8fafc">${title}</text>
    ${legend}${grid}<line x1="${left}" y1="${top}" x2="${left}" y2="${bottom}" stroke="#526987"/><line x1="${left}" y1="${bottom}" x2="${right}" y2="${bottom}" stroke="#526987"/>
    ${marks || '<text x="500" y="240" text-anchor="middle" font-family="Arial" font-size="20" fill="#cbd5e1">Sem dados para este período</text>'}
  </svg>`;
}

function svgToPng(svg) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1000;
      canvas.height = 420;
      const context = canvas.getContext('2d');
      if (!context) {
        reject(new Error('Não foi possível preparar o gráfico para exportação.'));
        return;
      }
      context.drawImage(image, 0, 0);
      resolve(canvas.toDataURL('image/png').split(',')[1]);
    };
    image.onerror = () => reject(new Error('Não foi possível gerar o gráfico para exportação.'));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

function Metric({ label, value, detail, icon, color = 'blue' }) {
  const colors = {
    blue: 'bg-blue-50 text-blue-700',
    amber: 'bg-amber-50 text-amber-700',
    red: 'bg-red-50 text-red-700',
    indigo: 'bg-indigo-50 text-indigo-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    slate: 'bg-slate-100 text-slate-700',
  };
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <span className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${colors[color]}`}><i aria-hidden="true" className={`fa-solid ${icon}`} /></span>
      <p className="text-2xl font-bold text-slate-900 dark:text-white">{value}</p>
      <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">{label}</p>
      {detail && <p className="mt-2 text-[11px] text-slate-500">{detail}</p>}
    </article>
  );
}

function Panel({ title, description, children }) {
  return (
    <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-6">
      <h2 className="text-lg font-bold text-slate-900 dark:text-white sm:text-xl">{title}</h2>
      {description && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function BarList({ items, empty = 'Sem dados para os filtros selecionados.' }) {
  if (!items.length) return <p className="py-8 text-center text-sm text-slate-500">{empty}</p>;
  const max = Math.max(1, ...items.map(item => Number(item.value || 0)));
  const ticks = Math.min(5, max);
  return (
    <div role="img" aria-label="Gráfico de barras horizontais">
      <ul className="space-y-2">
        {items.map(item => {
          const value = Number(item.value || 0);
          const barWidth = value ? (value / max) * 84 : 0;
          return <li key={item.label} className="grid grid-cols-[minmax(90px,30%)_1fr] items-center gap-3 text-sm">
            <span className="truncate text-right text-slate-600 dark:text-slate-300" title={item.label}>{item.label}</span>
            <div className="relative h-8 border-l border-slate-300 dark:border-slate-600">
              {Array.from({ length: ticks + 1 }, (_, index) => <span key={index} className={`pointer-events-none absolute inset-y-0 border-l border-dashed border-slate-200 dark:border-slate-700 ${index ? '' : 'hidden'}`} style={{ left: `${(index / ticks) * 84}%` }} />)}
              {value > 0 && <div className="absolute left-0 top-1/2 h-5 -translate-y-1/2 rounded-r bg-blue-600" style={{ width: `${barWidth}%` }} />}
              <strong className="absolute top-1/2 -translate-y-1/2 text-slate-800 dark:text-slate-100" style={{ left: `${Math.min(90, barWidth + 1)}%` }}>{formatNumber(value)}</strong>
            </div>
          </li>;
        })}
      </ul>
      <div className="mt-1 grid grid-cols-[minmax(90px,30%)_1fr] gap-3 text-[11px] text-slate-500"><span /><div className="relative h-5 border-t border-slate-300 dark:border-slate-600">{Array.from({ length: ticks + 1 }, (_, index) => <span key={index} className="absolute top-1 -translate-x-1/2" style={{ left: `${(index / ticks) * 84}%` }}>{formatNumber(Math.round((max * index) / ticks))}</span>)}</div></div>
    </div>
  );
}

function Trend({ items }) {
  const max = Math.max(1, ...items.flatMap(item => [Number(item.registradas || 0), Number(item.resolvidas || 0)]));
  const labelStep = Math.max(1, Math.ceil(items.length / 7));
  const ticks = Math.min(5, max);
  const height = 250;
  const top = 12;
  const bottom = 205;
  const chartLeft = 44;
  const chartRight = 990;
  const slot = (chartRight - chartLeft) / Math.max(items.length, 1);
  const barWidth = Math.min(24, slot * .32);
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-5 text-sm text-slate-600 dark:text-slate-300" aria-label="Legenda do gráfico">
        <span className="flex items-center gap-2"><i className="inline-block h-3 w-3 rounded-full bg-blue-600" />Registradas</span>
        <span className="flex items-center gap-2"><i className="inline-block h-3 w-3 rounded-full bg-emerald-500" />Resolvidas</span>
      </div>
      {items.length ? <svg viewBox={`0 0 1000 ${height}`} className="h-[250px] w-full" role="img" aria-label="Gráfico de colunas agrupadas: ocorrências registradas e resolvidas">
        <text transform="translate(14 130) rotate(-90)" textAnchor="middle" className="fill-slate-500 dark:fill-slate-400" fontSize="12">Quantidade</text>
        {Array.from({ length: ticks + 1 }, (_, index) => {
          const y = bottom - ((bottom - top) * index) / ticks;
          return <g key={index}><line x1={chartLeft} y1={y} x2={chartRight} y2={y} className="stroke-slate-200 dark:stroke-slate-700" strokeWidth="1" strokeDasharray="4 5" /><text x={chartLeft - 10} y={y + 4} textAnchor="end" className="fill-slate-500 dark:fill-slate-400" fontSize="12">{Math.round((max * index) / ticks)}</text></g>;
        })}
        <line x1={chartLeft} y1={bottom} x2={chartRight} y2={bottom} className="stroke-slate-400 dark:stroke-slate-600" />
        {items.map((item, index) => {
          const registradas = Number(item.registradas || 0);
          const resolvidas = Number(item.resolvidas || 0);
          const center = chartLeft + slot * (index + .5);
          const hRegistradas = (registradas / max) * (bottom - top);
          const hResolvidas = (resolvidas / max) * (bottom - top);
          return <g key={item.data}>
            <title>{`${formatDate(item.data)}: ${registradas} registradas, ${resolvidas} resolvidas`}</title>
            {registradas > 0 && <rect x={center - barWidth - 1} y={bottom - hRegistradas} width={barWidth} height={hRegistradas} rx="4" className="fill-blue-600" />}
            {resolvidas > 0 && <rect x={center + 1} y={bottom - hResolvidas} width={barWidth} height={hResolvidas} rx="4" className="fill-emerald-500" />}
            {(index % labelStep === 0 || index === items.length - 1) && <text x={center} y={bottom + 23} textAnchor="middle" className="fill-slate-500 dark:fill-slate-400" fontSize="12">{formatAxisDate(item.data)}</text>}
          </g>;
        })}
      </svg> : <p className="py-12 text-center text-sm text-slate-500">Sem dados para os filtros selecionados.</p>}
    </div>
  );
}

function statusItems(data) {
  return (Array.isArray(data?.porStatus) ? data.porStatus : []).map(item => ({ label: item.nome, value: item.total }));
}

function demandaChartItems(data) {
  return data.demanda.map(item => ({
    label: formatDate(item.data),
    registradas: Number(item.registradas || 0),
    resolvidas: Number(item.resolvidas || 0),
  }));
}

function chartItems(data, key) {
  return (Array.isArray(data?.[key]) ? data[key] : []).map(item => ({ label: item.nome, value: item.total }));
}

function normalizarDashboardData(raw) {
  const data = raw && typeof raw === 'object' ? raw : {};
  return {
    ...data,
    indicadores: {
      total: null,
      pendentes: null,
      em_analise: null,
      urgentes: null,
      resolvidos: null,
      taxaResolucao: null,
      ...(data.indicadores || {}),
    },
    porStatus: Array.isArray(data.porStatus) ? data.porStatus : [],
    porCategoria: Array.isArray(data.porCategoria) ? data.porCategoria : [],
    porBairro: Array.isArray(data.porBairro) ? data.porBairro : [],
    demanda: Array.isArray(data.demanda) ? data.demanda : [],
    granularidade: data.granularidade || 'dia',
    semSolucao: Array.isArray(data.semSolucao) ? data.semSolucao : [],
    atendimento: {
      media_atendimento_dias: null,
      mediana_atendimento_dias: null,
      media_resolucao_dias: null,
      mediana_resolucao_dias: null,
      ...(data.atendimento || {}),
    },
    qualidade: {
      total: null,
      sem_bairro: null,
      sem_categoria: null,
      sem_atualizacao_registrada: null,
      abertas_total: null,
      sem_atualizacao_30_dias: null,
      regraAtualizacaoDias: 30,
      ...(data.qualidade || {}),
    },
    comparativo: {
      total_anterior: null,
      resolvidas_anterior: null,
      periodoAnterior: { inicio: null, fim: null },
      ...(data.comparativo || {}),
    },
    opcoes: {
      categorias: Array.isArray(data.opcoes?.categorias) ? data.opcoes.categorias : [],
      bairros: Array.isArray(data.opcoes?.bairros)
        ? data.opcoes.bairros.filter(item => item && item.id != null && String(item.nome || '').trim())
        : [],
    },
  };
}

export default function Dashboard() {
  const [tab, setTab] = useState('visao-geral');
  const [periodo, setPeriodo] = useState(initialPeriod);
  const [filtros, setFiltros] = useState(() => ({ ...initialPeriod(), bairroId: '', categoriaId: '' }));
  const [bairroId, setBairroId] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [data, setData] = useState(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [exportando, setExportando] = useState('');
  const [atualizacao, setAtualizacao] = useState(0);

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    setErro('');
    api.get('/admin/dashboard', {
      params: {
        inicio: filtros.inicio,
        fim: filtros.fim,
        ...(filtros.bairroId ? { bairro_id: filtros.bairroId } : {}),
        ...(filtros.categoriaId ? { categoria_id: filtros.categoriaId } : {}),
        atualizacao,
      },
    })
      .then(response => { if (ativo) setData(normalizarDashboardData(response.data)); })
      .catch(error => {
        if (ativo) {
          setData(null);
          setErro(error.response?.data?.erro || 'Não foi possível carregar o dashboard.');
        }
      })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [filtros, atualizacao]);

  const aplicarFiltros = event => {
    event.preventDefault();
    setData(null);
    setFiltros({ ...periodo, bairroId, categoriaId });
  };

  const aplicarPreset = dias => {
    const fim = localIsoDate(new Date());
    const inicio = new Date(`${fim}T00:00:00.000Z`);
    inicio.setUTCDate(inicio.getUTCDate() - dias + 1);
    setPeriodo({ inicio: inicio.toISOString().slice(0, 10), fim });
  };

  const exportar = async tipo => {
    if (!data) return;
    setExportando(tipo);
    try {
      const tabInfo = TABS.find(item => item.id === tab);
      const titulo = `CityOn | ${tabInfo.label}`;
      const filtroTexto = `Bairro: ${data.filtros.bairro || 'Todos'} · Categoria: ${data.filtros.categoria || 'Todas'}`;
      if (tipo === 'pdf') {
        const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(18);
        pdf.text(titulo, 15, 15);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(9);
        pdf.text(`Período: ${formatDate(data.periodo.inicio)} a ${formatDate(data.periodo.fim)} · ${filtroTexto}`, 15, 22);
        pdf.text(`Última atualização: ${new Date(data.atualizadoEm).toLocaleString('pt-BR')}`, 15, 28);
        pdf.setFontSize(11);
        let y = 40;
        const writeMetric = (label, value) => { pdf.setFont('helvetica', 'bold'); pdf.text(label, 15, y); pdf.setFont('helvetica', 'normal'); pdf.text(String(value), 75, y); y += 7; };
        let charts = [];
        if (tab === 'visao-geral') {
          writeMetric('Total de ocorrências', data.indicadores.total);
          writeMetric('Pendentes', data.indicadores.pendentes);
          writeMetric('Em análise', data.indicadores.em_analise);
          writeMetric('Urgentes', data.indicadores.urgentes);
          writeMetric('Resolvidas', data.indicadores.resolvidos);
          writeMetric('Taxa de resolução', formatPercent(data.indicadores.taxaResolucao));
          charts = [
            { title: 'Bairros', values: chartItems(data, 'porBairro') },
            { title: 'Categorias', values: chartItems(data, 'porCategoria') },
            { title: `Evolução por ${data.granularidade}`, values: demandaChartItems(data), series: [{ key: 'registradas', color: '#2563eb', label: 'Registradas' }, { key: 'resolvidas', color: '#10b981', label: 'Resolvidas' }] },
          ];
        } else if (tab === 'atendimento') {
          writeMetric('Média até atendimento', formatDays(data.atendimento.media_atendimento_dias));
          writeMetric('Mediana até atendimento', formatDays(data.atendimento.mediana_atendimento_dias));
          writeMetric('Média até resolução', formatDays(data.atendimento.media_resolucao_dias));
          writeMetric('Mediana até resolução', formatDays(data.atendimento.mediana_resolucao_dias));
          writeMetric('Sem solução', data.semSolucao.length);
          charts = [{ title: 'Distribuição atual por status', values: statusItems(data) }];
        } else if (tab === 'demanda') {
          writeMetric('Registradas no período', data.indicadores.total);
          writeMetric('Resolvidas no período', data.demanda.reduce((sum, item) => sum + Number(item.resolvidas || 0), 0));
          writeMetric('Registradas no período anterior', data.comparativo.total_anterior);
          writeMetric('Resolvidas no período anterior', data.comparativo.resolvidas_anterior);
          charts = [
            { title: `Evolução por ${data.granularidade}`, values: demandaChartItems(data), series: [{ key: 'registradas', color: '#2563eb', label: 'Registradas' }, { key: 'resolvidas', color: '#10b981', label: 'Resolvidas' }] },
            { title: 'Categorias', values: chartItems(data, 'porCategoria') },
            { title: 'Bairros', values: chartItems(data, 'porBairro') },
          ];
        } else {
          writeMetric('Sem bairro', `${data.qualidade.sem_bairro} (${percentage(data.qualidade.sem_bairro, data.qualidade.total)})`);
          writeMetric('Sem categoria', `${data.qualidade.sem_categoria} (${percentage(data.qualidade.sem_categoria, data.qualidade.total)})`);
          writeMetric('Sem atualização registrada', `${data.qualidade.sem_atualizacao_registrada} (${percentage(data.qualidade.sem_atualizacao_registrada, data.qualidade.total)})`);
          writeMetric('Abertas sem atualização >30 dias', `${data.qualidade.sem_atualizacao_30_dias} (${percentage(data.qualidade.sem_atualizacao_30_dias, data.qualidade.abertas_total)})`);
          pdf.setFontSize(9);
          pdf.text('Considera somente ocorrências não resolvidas; usa a última atualização ou, se ausente, a data de registro.', 15, y + 4);
        }
        for (const chart of charts) {
          pdf.addPage();
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(14);
          pdf.text(`${titulo} · ${chart.title}`, 15, 15);
          const image = await svgToPng(chartSvg(chart.title, chart.values, 'value', chart.series));
          pdf.addImage(`data:image/png;base64,${image}`, 'PNG', 15, 25, 260, 110);
        }
        pdf.save(`cityon-${tab}-${data.periodo.inicio}-${data.periodo.fim}.pdf`);
      } else {
        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'CityOn';
        const sheet = workbook.addWorksheet(tabInfo.label.slice(0, 31));
        sheet.columns = [{ width: 38 }, { width: 28 }, { width: 24 }];
        sheet.addRows([
          [titulo],
          ['Período', `${formatDate(data.periodo.inicio)} a ${formatDate(data.periodo.fim)}`],
          ['Bairro', data.filtros.bairro || 'Todos'],
          ['Categoria', data.filtros.categoria || 'Todas'],
          ['Última atualização', new Date(data.atualizadoEm).toLocaleString('pt-BR')],
          [],
          ['Indicador', 'Valor', 'Observação'],
        ]);
        const addRows = rows => rows.forEach(row => sheet.addRow(row));
        if (tab === 'visao-geral') {
          addRows([
            ['Total de ocorrências', data.indicadores.total, 'Período selecionado'],
            ['Pendentes', data.indicadores.pendentes, 'Período selecionado'],
            ['Em análise', data.indicadores.em_analise, 'Período selecionado'],
            ['Urgentes', data.indicadores.urgentes, 'Período selecionado'],
            ['Resolvidas', data.indicadores.resolvidos, 'Período selecionado'],
            ['Taxa de resolução', formatPercent(data.indicadores.taxaResolucao), 'Período selecionado'],
          ]);
          addRows([[], ['Bairro', 'Ocorrências'], ...data.porBairro.map(item => [item.nome, item.total]), [], ['Categoria', 'Ocorrências'], ...data.porCategoria.map(item => [item.nome, item.total])]);
        } else if (tab === 'atendimento') {
          addRows([
            ['Média até primeiro atendimento', formatDays(data.atendimento.media_atendimento_dias), 'Baseado no primeiro status diferente de Pendente'],
            ['Mediana até primeiro atendimento', formatDays(data.atendimento.mediana_atendimento_dias), 'Baseado no histórico disponível'],
            ['Média até resolução', formatDays(data.atendimento.media_resolucao_dias), 'Baseado no primeiro status Resolvido'],
            ['Mediana até resolução', formatDays(data.atendimento.mediana_resolucao_dias), 'Baseado no histórico disponível'],
            ['Sem solução', data.semSolucao.length, 'Ocorrências sem status Resolvido'],
          ]);
          addRows([[], ['Status', 'Quantidade'], ...data.porStatus.map(item => [item.nome, item.total]), [], ['Ocorrência sem solução', 'Status', 'Dias desde o registro'], ...data.semSolucao.map(item => [item.titulo, item.status, item.dias_desde_registro])]);
        } else if (tab === 'demanda') {
          addRows([
            ['Registradas no período', data.indicadores.total, 'Período selecionado'],
            ['Resolvidas no período', data.demanda.reduce((sum, item) => sum + item.resolvidas, 0), 'Eventos Resolvido no histórico'],
            ['Registradas no período anterior', data.comparativo.total_anterior, `${formatDate(data.comparativo.periodoAnterior.inicio)} a ${formatDate(data.comparativo.periodoAnterior.fim)}`],
            ['Resolvidas no período anterior', data.comparativo.resolvidas_anterior, 'Eventos Resolvido no histórico'],
          ]);
          addRows([[], ['Período', 'Registradas', 'Resolvidas'], ...data.demanda.map(item => [item.data, item.registradas, item.resolvidas]), [], ['Categoria', 'Ocorrências'], ...data.porCategoria.map(item => [item.nome, item.total]), [], ['Bairro', 'Ocorrências'], ...data.porBairro.map(item => [item.nome, item.total])]);
        } else {
          addRows([
            ['Sem bairro', data.qualidade.sem_bairro, percentage(data.qualidade.sem_bairro, data.qualidade.total)],
            ['Sem categoria', data.qualidade.sem_categoria, percentage(data.qualidade.sem_categoria, data.qualidade.total)],
            ['Sem atualização registrada', data.qualidade.sem_atualizacao_registrada, percentage(data.qualidade.sem_atualizacao_registrada, data.qualidade.total)],
            ['Abertas sem atualização há mais de 30 dias', data.qualidade.sem_atualizacao_30_dias, `${percentage(data.qualidade.sem_atualizacao_30_dias, data.qualidade.abertas_total)} das ocorrências não resolvidas; critério: última atualização ou data de registro há mais de 30 dias.`],
          ]);
        }
        sheet.getRow(1).font = { bold: true, size: 16, color: { argb: 'FF173B80' } };
        sheet.getRow(7).font = { bold: true, color: { argb: 'FFFFFFFF' } };
        sheet.getRow(7).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF244A9A' } };
        const excelCharts = tab === 'visao-geral'
          ? [
            { title: 'Bairros', values: chartItems(data, 'porBairro') },
            { title: 'Categorias', values: chartItems(data, 'porCategoria') },
            { title: `Evolução por ${data.granularidade}`, values: demandaChartItems(data), series: [{ key: 'registradas', color: '#2563eb', label: 'Registradas' }, { key: 'resolvidas', color: '#10b981', label: 'Resolvidas' }] },
          ]
          : tab === 'atendimento'
            ? [{ title: 'Distribuição por status', values: statusItems(data) }]
            : tab === 'demanda'
              ? [
                { title: `Evolução por ${data.granularidade}`, values: demandaChartItems(data), series: [{ key: 'registradas', color: '#2563eb', label: 'Registradas' }, { key: 'resolvidas', color: '#10b981', label: 'Resolvidas' }] },
                { title: 'Categorias', values: chartItems(data, 'porCategoria') },
                { title: 'Bairros', values: chartItems(data, 'porBairro') },
              ]
              : [];
        for (let index = 0; index < excelCharts.length; index += 1) {
          const imageId = workbook.addImage({
            base64: await svgToPng(chartSvg(excelCharts[index].title, excelCharts[index].values, 'value', excelCharts[index].series)),
            extension: 'png',
          });
          sheet.addImage(imageId, { tl: { col: 4, row: 1 + index * 22 }, ext: { width: 620, height: 260 } });
        }
        const buffer = await workbook.xlsx.writeBuffer();
        saveBlob(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `cityon-${tab}-${data.periodo.inicio}-${data.periodo.fim}.xlsx`);
      }
    } catch (error) {
      setErro(error.message || `Não foi possível gerar o ${tipo.toUpperCase()}.`);
    } finally {
      setExportando('');
    }
  };

  const options = data?.opcoes || { bairros: [], categorias: [] };
  const total = data?.indicadores?.total || 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[.2em] text-brand">Gestão urbana</p>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">Dashboard administrativo</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-300">Indicadores organizados por tema, com dados reais disponíveis no CityOn.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn-outline" disabled={!data || Boolean(exportando)} onClick={() => exportar('pdf')}><i className="fa-solid fa-file-pdf mr-2" />{exportando === 'pdf' ? 'Gerando…' : 'PDF'}</button>
          <button type="button" className="btn-primary" disabled={!data || Boolean(exportando)} onClick={() => exportar('excel')}><i className="fa-solid fa-file-excel mr-2" />{exportando === 'excel' ? 'Gerando…' : 'Excel'}</button>
        </div>
      </header>

      <form onSubmit={aplicarFiltros} className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] lg:items-end">
          <label className="label mb-0">Data inicial<input className="input mt-1.5" type="date" required value={periodo.inicio} max={periodo.fim} onChange={event => setPeriodo(current => ({ ...current, inicio: event.target.value }))} /></label>
          <label className="label mb-0">Data final<input className="input mt-1.5" type="date" required value={periodo.fim} min={periodo.inicio} max={localIsoDate(new Date())} onChange={event => setPeriodo(current => ({ ...current, fim: event.target.value }))} /></label>
          <label className="label mb-0">Bairro<select className="input mt-1.5" value={bairroId} onChange={event => setBairroId(event.target.value)}><option value="">Todos os bairros</option>{options.bairros.map(item => <option key={item.id} value={item.id}>{item.nome}</option>)}</select>{!options.bairros.length && <span className="mt-1 block text-xs font-normal text-slate-500">Nenhum bairro está cadastrado.</span>}</label>
          <label className="label mb-0">Categoria<select className="input mt-1.5" value={categoriaId} onChange={event => setCategoriaId(event.target.value)}><option value="">Todas as categorias</option>{options.categorias.map(item => <option key={item.id} value={item.id}>{item.nome}</option>)}</select></label>
          <button className="btn-primary min-h-11" type="submit" disabled={carregando}><i className="fa-solid fa-filter mr-2" />Aplicar</button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>Atalhos:</span>{[7, 30, 90].map(days => <button key={days} type="button" className="rounded-full border border-slate-300 px-3 py-1 hover:border-brand hover:text-brand dark:border-slate-600" onClick={() => aplicarPreset(days)}>{days} dias</button>)}
          <span className="ml-auto">{carregando ? 'Atualizando dados…' : data ? `Última atualização: ${new Date(data.atualizadoEm).toLocaleString('pt-BR')}` : 'Dados indisponíveis'} {data && <button type="button" className="ml-2 font-semibold text-brand hover:underline" onClick={() => setAtualizacao(value => value + 1)}>Atualizar</button>}</span>
        </div>
      </form>

      <nav className="mb-5 flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-700" aria-label="Seções do dashboard">
        {TABS.map(item => <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${tab === item.id ? 'bg-brand text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`} aria-current={tab === item.id ? 'page' : undefined}><i className={`fa-solid ${item.icon} mr-2`} />{item.label}</button>)}
      </nav>

      {erro && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{erro}<button type="button" className="ml-2 font-semibold underline" onClick={() => setAtualizacao(value => value + 1)}>Tentar novamente</button></div>}
      {carregando && !data && <div role="status" className="flex h-56 items-center justify-center gap-3 text-slate-600"><i className="fa-solid fa-circle-notch fa-spin text-2xl text-brand" />Carregando dashboard…</div>}
      {data && (
        <>
          <div className="mb-4 flex flex-wrap justify-between gap-2 text-xs text-slate-500"><span>Período considerado: {formatDate(data.periodo.inicio)} – {formatDate(data.periodo.fim)}</span><span>Fuso dos filtros: {data.fusoHorario}</span></div>
          {tab === 'visao-geral' && <section className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
              <Metric label="Total" value={formatNumber(data.indicadores.total)} icon="fa-clipboard-list" />
              <Metric label="Pendentes" value={formatNumber(data.indicadores.pendentes)} icon="fa-hourglass-half" color="amber" />
              <Metric label="Em análise" value={formatNumber(data.indicadores.em_analise)} icon="fa-magnifying-glass" color="indigo" />
              <Metric label="Urgentes" value={formatNumber(data.indicadores.urgentes)} icon="fa-triangle-exclamation" color="red" />
              <Metric label="Resolvidas" value={formatNumber(data.indicadores.resolvidos)} icon="fa-circle-check" color="emerald" />
              <Metric label="Taxa de resolução" value={formatPercent(data.indicadores.taxaResolucao)} icon="fa-chart-pie" color="emerald" />
            </div>
            <Panel title="Registros e resoluções ao longo do tempo" description={`Ocorrências registradas e concluídas por ${data.granularidade}.`}><Trend items={data.demanda} /></Panel>
            <div className="grid gap-4 lg:grid-cols-2"><Panel title="Ocorrências por bairro" description="Total por localidade"><BarList items={chartItems(data, 'porBairro')} /></Panel><Panel title="Ocorrências por categoria" description="Distribuição das ocorrências"><BarList items={chartItems(data, 'porCategoria')} /></Panel></div>
          </section>}
          {tab === 'atendimento' && <section className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Metric label="Média até atendimento" value={formatDays(data.atendimento.media_atendimento_dias)} icon="fa-stopwatch" />
              <Metric label="Mediana até atendimento" value={formatDays(data.atendimento.mediana_atendimento_dias)} icon="fa-chart-simple" />
              <Metric label="Média até resolução" value={formatDays(data.atendimento.media_resolucao_dias)} icon="fa-clock" color="emerald" />
              <Metric label="Mediana até resolução" value={formatDays(data.atendimento.mediana_resolucao_dias)} icon="fa-chart-line" color="emerald" />
              <Metric label="Sem solução" value={formatNumber(data.semSolucao.length)} icon="fa-list-check" color="amber" />
            </div>
            <div className="grid gap-4 lg:grid-cols-2"><Panel title="Distribuição atual por status" description="Quantidade de ocorrências em cada status"><BarList items={statusItems(data)} /></Panel><Panel title="Ocorrências sem solução" description="Status atual e tempo desde o registro. Não representa classificação de atraso."><div className="max-h-80 overflow-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="p-2">Ocorrência</th><th className="p-2">Status</th><th className="p-2">Desde o registro</th></tr></thead><tbody>{data.semSolucao.map(item => <tr key={item.id} className="border-b border-slate-100 dark:border-slate-800"><td className="p-2 text-slate-700 dark:text-slate-200">{item.titulo}</td><td className="p-2">{item.status}</td><td className="p-2">{formatDays(item.dias_desde_registro)}</td></tr>)}</tbody></table>{!data.semSolucao.length && <p className="py-8 text-center text-sm text-slate-500">Nenhuma ocorrência sem solução no período.</p>}</div></Panel></div>
            <p className="text-xs text-slate-500">Os tempos usam o histórico disponível: primeiro status diferente de Pendente e primeiro status Resolvido. Sem histórico suficiente, o valor permanece indisponível.</p>
          </section>}
          {tab === 'demanda' && <section className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Metric label="Registradas no período" value={formatNumber(data.indicadores.total)} icon="fa-inbox" /><Metric label="Resolvidas no período" value={formatNumber(data.demanda.reduce((sum, item) => sum + Number(item.resolvidas || 0), 0))} icon="fa-circle-check" color="emerald" /><Metric label="Registradas no período anterior" value={formatNumber(data.comparativo.total_anterior)} icon="fa-clock-rotate-left" color="slate" /><Metric label="Resolvidas no período anterior" value={formatNumber(data.comparativo.resolvidas_anterior)} icon="fa-clock-rotate-left" color="slate" /></div>
            <Panel title="Registros e resoluções ao longo do tempo" description={`Registros usam criado_em; resoluções são eventos Resolvido no histórico. Agrupamento por ${data.granularidade}.`}><Trend items={data.demanda} /></Panel>
            <div className="grid gap-4 lg:grid-cols-2"><Panel title="Ocorrências por categoria" description="Distribuição das ocorrências"><BarList items={chartItems(data, 'porCategoria')} /></Panel><Panel title="Ocorrências por bairro" description="Total por localidade"><BarList items={chartItems(data, 'porBairro')} /></Panel></div>
            <p className="text-xs text-slate-500">Período anterior equivalente: {formatDate(data.comparativo.periodoAnterior.inicio)} – {formatDate(data.comparativo.periodoAnterior.fim)}.</p>
          </section>}
          {tab === 'qualidade' && <section className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Sem bairro" value={`${formatNumber(data.qualidade.sem_bairro)} (${percentage(data.qualidade.sem_bairro, data.qualidade.total)})`} icon="fa-location-dot" color="amber" /><Metric label="Sem categoria" value={`${formatNumber(data.qualidade.sem_categoria)} (${percentage(data.qualidade.sem_categoria, data.qualidade.total)})`} icon="fa-tags" color="amber" /><Metric label="Sem atualização registrada" value={`${formatNumber(data.qualidade.sem_atualizacao_registrada)} (${percentage(data.qualidade.sem_atualizacao_registrada, data.qualidade.total)})`} icon="fa-rotate" color="slate" /><Metric label="Abertas sem atualização há mais de 30 dias" value={`${formatNumber(data.qualidade.sem_atualizacao_30_dias)} (${percentage(data.qualidade.sem_atualizacao_30_dias, data.qualidade.abertas_total)})`} detail={`Base: ${formatNumber(data.qualidade.abertas_total)} ocorrências não resolvidas`} icon="fa-clock-rotate-left" color="amber" /></div>
            <Panel title="Critério dos indicadores" description="Atualização considerada recente: realizada nos últimos 30 dias."><p className="text-sm text-slate-600 dark:text-slate-300">O indicador de atualização conta ocorrências não resolvidas cuja última atualização ocorreu há mais de 30 dias. Se não houver data de atualização, usa a data de registro. O período de criação não limita esse indicador; os filtros de bairro e categoria são respeitados. Os outros indicadores consideram ocorrências não excluídas no período selecionado. A categoria é obrigatória no cadastro atual; registros sem categoria são contabilizados caso existam dados legados.</p></Panel>
          </section>}
          {total === 0 && tab !== 'qualidade' && <p role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">Não há ocorrências no período e com os filtros selecionados.</p>}
        </>
      )}
    </div>
  );
}
