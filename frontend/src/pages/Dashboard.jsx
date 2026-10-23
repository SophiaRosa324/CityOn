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
  const left = 240;
  const right = 950;
  const top = 60;
  const rowHeight = values.length ? Math.min(35, 305 / values.length) : 35;
  const seriesList = series || [{ key: valueKey, color: '#2563eb', label: '' }];
  const max = Math.max(1, ...values.flatMap(item => seriesList.map(itemSeries => Number(item[itemSeries.key] || 0))));
  const rows = values.map((item, index) => {
    const y = top + index * rowHeight;
    const label = String(item.label).replace(/[<>&'"]/g, '');
    const bars = seriesList.map((itemSeries, seriesIndex) => {
      const value = Number(item[itemSeries.key] || 0);
      const barWidth = (value / max) * (right - left - 80);
      const offset = seriesIndex * Math.max(9, rowHeight / seriesList.length);
      return `<rect x="${left}" y="${y + 3 + offset}" width="${barWidth}" height="${Math.max(6, rowHeight / seriesList.length - 3)}" rx="3" fill="${itemSeries.color}"/>
        <text x="${left + barWidth + 8}" y="${y + rowHeight * .68 + offset}" font-family="Arial" font-size="14" fill="#0f172a">${value}</text>`;
    }).join('');
    return `<text x="${left - 12}" y="${y + rowHeight * .68}" text-anchor="end" font-family="Arial" font-size="17" fill="#334155">${label}</text>${bars}`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect width="100%" height="100%" fill="white"/>
    <text x="30" y="38" font-family="Arial" font-size="26" font-weight="700" fill="#0f172a">${title}</text>
    ${seriesList.filter(item => item.label).map((item, index) => `<rect x="${left + index * 180}" y="24" width="12" height="12" fill="${item.color}"/><text x="${left + 18 + index * 180}" y="35" font-family="Arial" font-size="14" fill="#334155">${item.label}</text>`).join('')}
    ${rows || '<text x="500" y="220" text-anchor="middle" font-size="22" fill="#64748b">Sem dados</text>'}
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
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <h2 className="text-base font-bold text-slate-900 dark:text-white">{title}</h2>
      {description && <p className="mt-1 text-xs text-slate-500">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function BarList({ items, empty = 'Sem dados para os filtros selecionados.' }) {
  const max = Math.max(1, ...items.map(item => Number(item.value || 0)));
  if (!items.length) return <p className="py-8 text-center text-sm text-slate-500">{empty}</p>;
  return (
    <ul className="space-y-3">
      {items.map(item => (
        <li key={item.label}>
          <div className="mb-1 flex justify-between gap-3 text-sm">
            <span className="truncate text-slate-700 dark:text-slate-200">{item.label}</span>
            <strong className="text-slate-900 dark:text-white">{formatNumber(item.value)}</strong>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
            <div className="h-full rounded-full bg-blue-600" style={{ width: `${item.value ? Math.max(2, item.value / max * 100) : 0}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Trend({ items }) {
  const max = Math.max(1, ...items.flatMap(item => [Number(item.registradas || 0), Number(item.resolvidas || 0)]));
  const labelStep = Math.max(1, Math.ceil(items.length / 7));
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-300" aria-label="Legenda do gráfico">
        <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-blue-600" />Registradas</span>
        <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-emerald-500" />Resolvidas</span>
      </div>
      <div className="grid h-48 items-end gap-1 border-b border-l border-slate-200 px-2 dark:border-slate-700" style={{ gridTemplateColumns: `repeat(${Math.max(items.length, 1)}, minmax(0, 1fr))` }}>
        {items.map(item => {
          const registradas = Number(item.registradas || 0);
          const resolvidas = Number(item.resolvidas || 0);
          return <div key={item.data} className="group flex h-full min-w-0 items-end justify-center gap-px" title={`${formatDate(item.data)}: ${registradas} registradas, ${resolvidas} resolvidas`}>
            <div className="w-1/2 max-w-5 rounded-t bg-blue-600" style={{ height: `${registradas ? Math.max(3, registradas / max * 100) : 0}%` }} />
            <div className="w-1/2 max-w-5 rounded-t bg-emerald-500" style={{ height: `${resolvidas ? Math.max(3, resolvidas / max * 100) : 0}%` }} />
          </div>;
        })}
      </div>
      {items.length > 0 && <div className="mt-2 grid text-xs text-slate-500" style={{ gridTemplateColumns: `repeat(${Math.max(items.length, 1)}, minmax(0, 1fr))` }}>{items.map((item, index) => <span key={item.data} className={index % labelStep === 0 || index === items.length - 1 ? 'truncate text-center' : 'invisible'}>{formatDate(item.data)}</span>)}</div>}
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
          pdf.setFontSize(9);
          pdf.text('Atualização recente: indisponível — não existe regra oficial de recência.', 15, y + 4);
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
            ['Atualização recente', 'Indisponível', 'Não existe regra oficial de recência.'],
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
            <Panel title="Evolução de registros e resoluções" description={`Período agrupado por ${data.granularidade}; os intervalos sem ocorrências permanecem na série.`}><Trend items={data.demanda} /></Panel>
            <div className="grid gap-4 lg:grid-cols-2"><Panel title="Bairros com maior volume"><BarList items={chartItems(data, 'porBairro')} /></Panel><Panel title="Categorias com maior volume"><BarList items={chartItems(data, 'porCategoria')} /></Panel></div>
          </section>}
          {tab === 'atendimento' && <section className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Metric label="Média até atendimento" value={formatDays(data.atendimento.media_atendimento_dias)} icon="fa-stopwatch" />
              <Metric label="Mediana até atendimento" value={formatDays(data.atendimento.mediana_atendimento_dias)} icon="fa-chart-simple" />
              <Metric label="Média até resolução" value={formatDays(data.atendimento.media_resolucao_dias)} icon="fa-clock" color="emerald" />
              <Metric label="Mediana até resolução" value={formatDays(data.atendimento.mediana_resolucao_dias)} icon="fa-chart-line" color="emerald" />
              <Metric label="Sem solução" value={formatNumber(data.semSolucao.length)} icon="fa-list-check" color="amber" />
            </div>
            <div className="grid gap-4 lg:grid-cols-2"><Panel title="Distribuição atual por status"><BarList items={statusItems(data)} /></Panel><Panel title="Ocorrências sem solução" description="Status atual e tempo desde o registro. Não representa classificação de atraso."><div className="max-h-80 overflow-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="p-2">Ocorrência</th><th className="p-2">Status</th><th className="p-2">Desde o registro</th></tr></thead><tbody>{data.semSolucao.map(item => <tr key={item.id} className="border-b border-slate-100 dark:border-slate-800"><td className="p-2 text-slate-700 dark:text-slate-200">{item.titulo}</td><td className="p-2">{item.status}</td><td className="p-2">{formatDays(item.dias_desde_registro)}</td></tr>)}</tbody></table>{!data.semSolucao.length && <p className="py-8 text-center text-sm text-slate-500">Nenhuma ocorrência sem solução no período.</p>}</div></Panel></div>
            <p className="text-xs text-slate-500">Os tempos usam o histórico disponível: primeiro status diferente de Pendente e primeiro status Resolvido. Sem histórico suficiente, o valor permanece indisponível.</p>
          </section>}
          {tab === 'demanda' && <section className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Metric label="Registradas no período" value={formatNumber(data.indicadores.total)} icon="fa-inbox" /><Metric label="Resolvidas no período" value={formatNumber(data.demanda.reduce((sum, item) => sum + Number(item.resolvidas || 0), 0))} icon="fa-circle-check" color="emerald" /><Metric label="Registradas no período anterior" value={formatNumber(data.comparativo.total_anterior)} icon="fa-clock-rotate-left" color="slate" /><Metric label="Resolvidas no período anterior" value={formatNumber(data.comparativo.resolvidas_anterior)} icon="fa-clock-rotate-left" color="slate" /></div>
            <Panel title="Evolução de registros e resoluções" description={`Registros usam criado_em; resoluções são eventos Resolvido no histórico. Agrupamento: ${data.granularidade}.`}><Trend items={data.demanda} /></Panel>
            <div className="grid gap-4 lg:grid-cols-2"><Panel title="Por categoria"><BarList items={chartItems(data, 'porCategoria')} /></Panel><Panel title="Por bairro"><BarList items={chartItems(data, 'porBairro')} /></Panel></div>
            <p className="text-xs text-slate-500">Período anterior equivalente: {formatDate(data.comparativo.periodoAnterior.inicio)} – {formatDate(data.comparativo.periodoAnterior.fim)}.</p>
          </section>}
          {tab === 'qualidade' && <section className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3"><Metric label="Sem bairro" value={`${formatNumber(data.qualidade.sem_bairro)} (${percentage(data.qualidade.sem_bairro, total)})`} icon="fa-location-dot" color="amber" /><Metric label="Sem categoria" value={`${formatNumber(data.qualidade.sem_categoria)} (${percentage(data.qualidade.sem_categoria, total)})`} icon="fa-tags" color="amber" /><Metric label="Sem atualização registrada" value={`${formatNumber(data.qualidade.sem_atualizacao_registrada)} (${percentage(data.qualidade.sem_atualizacao_registrada, total)})`} icon="fa-rotate" color="slate" /></div>
            <Panel title="Atualização recente" description="Não há uma regra oficial de recência ou prazo no modelo atual."><div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">Indicador indisponível. Para habilitá-lo, é necessário definir oficialmente o intervalo que caracteriza uma atualização como recente.</div></Panel>
            <Panel title="Critério dos indicadores"><p className="text-sm text-slate-600 dark:text-slate-300">Os percentuais usam o total de ocorrências não excluídas no período e com os filtros selecionados. A categoria é obrigatória no cadastro atual; registros sem categoria são contabilizados caso existam dados legados.</p></Panel>
          </section>}
          {total === 0 && <p role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">Não há ocorrências no período e com os filtros selecionados.</p>}
        </>
      )}
    </div>
  );
}
