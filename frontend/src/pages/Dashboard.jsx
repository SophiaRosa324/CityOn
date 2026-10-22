import { useEffect, useState } from 'react';
import ExcelJS from 'exceljs';
import { jsPDF } from 'jspdf';
import api from '../services/api';

const numberFormat = new Intl.NumberFormat('pt-BR');
const dateFormat = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' });

function localIsoDate(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

function initialPeriod() {
  const fim = localIsoDate(new Date());
  const start = new Date(`${fim}T00:00:00.000Z`);
  start.setUTCDate(start.getUTCDate() - 29);
  return { inicio: start.toISOString().slice(0, 10), fim };
}

function formatDate(value) {
  if (!value) return '—';
  return dateFormat.format(new Date(`${value.slice(0, 10)}T00:00:00.000Z`));
}

function getChartData(data) {
  return [
    { title: 'Ocorrências por categoria', name: 'Categorias', values: data.porCategoria.map(item => ({ label: item.nome, value: item.total })) },
    { title: 'Ocorrências por status', name: 'Status', values: data.porStatus.map(item => ({ label: item.nome, value: item.total })) },
    { title: 'Ocorrências por bairro', name: 'Bairros', values: data.porBairro.map(item => ({ label: item.nome, value: item.total })) },
    { title: 'Evolução diária de ocorrências', name: 'Evolução diária', line: true, values: data.tendencia.map(item => ({ label: formatDate(item.data), value: item.total, date: item.data })) },
  ];
}

function chartSvg(title, values, line = false) {
  const width = 1000;
  const height = 420;
  const left = 240;
  const right = 950;
  const top = 60;
  const bottom = 365;
  const max = Math.max(1, ...values.map(item => Number(item.value)));
  const axis = `<line x1="${left}" y1="${bottom}" x2="${right}" y2="${bottom}" stroke="#94a3b8" stroke-width="2"/>`;

  if (line) {
    const step = values.length > 1 ? (right - left) / (values.length - 1) : 0;
    const points = values.map((item, index) => (
      `${left + index * step},${bottom - (Number(item.value) / max) * (bottom - top)}`
    )).join(' ');
    const marks = values.filter((_, index) => index === 0 || index === values.length - 1 || index % Math.ceil(values.length / 6) === 0);
    const labels = marks.map(item => {
      const index = values.indexOf(item);
      const x = left + index * step;
      return `<text x="${x}" y="398" text-anchor="middle" font-size="18" fill="#475569">${item.label}</text>`;
    }).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <rect width="100%" height="100%" fill="white"/><text x="30" y="38" font-family="Arial" font-size="26" font-weight="700" fill="#0f172a">${title}</text>
      ${axis}${values.length ? `<polyline points="${points}" fill="none" stroke="#2563eb" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>` : ''}
      ${labels || '<text x="500" y="220" text-anchor="middle" font-size="22" fill="#64748b">Sem ocorrências no período</text>'}</svg>`;
  }

  const rowHeight = values.length ? Math.min(35, (bottom - top) / values.length) : 35;
  const rows = values.map((item, index) => {
    const y = top + index * rowHeight;
    const barWidth = (Number(item.value) / max) * (right - left - 80);
    const label = String(item.label).replace(/[<>&'"]/g, '');
    return `<text x="${left - 12}" y="${y + rowHeight * 0.68}" text-anchor="end" font-family="Arial" font-size="17" fill="#334155">${label}</text>
      <rect x="${left}" y="${y + 3}" width="${barWidth}" height="${Math.max(8, rowHeight - 8)}" rx="5" fill="#2563eb"/>
      <text x="${left + barWidth + 10}" y="${y + rowHeight * 0.68}" font-family="Arial" font-size="17" fill="#0f172a">${item.value}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="100%" height="100%" fill="white"/><text x="30" y="38" font-family="Arial" font-size="26" font-weight="700" fill="#0f172a">${title}</text>
    ${rows || '<text x="500" y="220" text-anchor="middle" font-size="22" fill="#64748b">Sem ocorrências no período</text>'}</svg>`;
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
        reject(new Error('Não foi possível preparar os gráficos para exportação.'));
        return;
      }
      context.drawImage(image, 0, 0);
      resolve(canvas.toDataURL('image/png').split(',')[1]);
    };
    image.onerror = () => reject(new Error('Não foi possível gerar a imagem de um gráfico.'));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function BarChart({ title, values, inicio, fim, color = 'bg-blue-600' }) {
  const max = Math.max(1, ...values.map(item => Number(item.value)));
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <h2 className="text-base font-bold text-slate-900">{title}</h2>
      <p className="mb-4 mt-1 text-xs text-slate-500">Período: {formatDate(inicio)} – {formatDate(fim)}</p>
      {values.length ? (
        <ul className="space-y-3" aria-label={title}>
          {values.map(item => (
            <li key={item.label}>
              <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                <span className="truncate text-slate-700 dark:text-slate-200">{item.label}</span>
                <span className="font-semibold tabular-nums text-slate-900 dark:text-white">{numberFormat.format(item.value)}</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700" role="img" aria-label={`${item.label}: ${item.value}`}>
                <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(item.value ? 2 : 0, (item.value / max) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-8 text-center text-sm text-slate-500">Sem ocorrências para os filtros selecionados.</p>
      )}
    </section>
  );
}

function TrendChart({ values, inicio, fim }) {
  const max = Math.max(1, ...values.map(item => Number(item.total)));
  const points = values.map((item, index) => {
    const x = values.length > 1 ? (index / (values.length - 1)) * 100 : 50;
    const y = 100 - (Number(item.total) / max) * 84;
    return `${x},${y}`;
  }).join(' ');
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900">Evolução das ocorrências</h2>
          <p className="mt-1 text-xs text-slate-500">Quantidade registrada por dia · {formatDate(inicio)} – {formatDate(fim)}</p>
        </div>
        <span className="flex items-center gap-2 text-xs text-slate-500"><span className="h-2.5 w-2.5 rounded-full bg-blue-600" />Ocorrências criadas</span>
      </div>
      {values.length ? (
        <>
          <div className="mt-5 h-48 sm:h-56">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full" role="img" aria-label="Gráfico de linha da quantidade diária de ocorrências">
              {[16, 37, 58, 79].map(y => <line key={y} x1="0" y1={y} x2="100" y2={y} stroke="currentColor" className="text-slate-200 dark:text-slate-700" strokeWidth=".5" />)}
              {values.length > 1 && <polygon points={`0,100 ${points} 100,100`} fill="rgba(37, 99, 235, .12)" />}
              <polyline points={points} fill="none" stroke="#2563eb" strokeWidth="2" vectorEffect="non-scaling-stroke" />
              {values.map((item, index) => {
                const x = values.length > 1 ? (index / (values.length - 1)) * 100 : 50;
                const y = 100 - (Number(item.total) / max) * 84;
                return <circle key={item.data} cx={x} cy={y} r="1.2" fill="#2563eb"><title>{formatDate(item.data)}: {item.total}</title></circle>;
              })}
            </svg>
          </div>
          <div className="mt-2 flex justify-between text-xs text-slate-500">
            <span>{formatDate(values[0].data)}</span>
            <span>{numberFormat.format(Math.max(...values.map(item => item.total)))} no dia de maior volume</span>
            <span>{formatDate(values[values.length - 1].data)}</span>
          </div>
        </>
      ) : <p className="py-12 text-center text-sm text-slate-500">Sem ocorrências para os filtros selecionados.</p>}
    </section>
  );
}

export default function Dashboard() {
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
      .then(resposta => { if (ativo) setData(resposta.data); })
      .catch(error => {
        if (ativo) {
          setData(null);
          setErro(error.response?.data?.erro || 'Não foi possível carregar o dashboard. Tente novamente.');
        }
      })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [filtros, atualizacao]);

  const aplicarPreset = dias => {
    const fim = localIsoDate(new Date());
    const inicioData = new Date(`${fim}T00:00:00.000Z`);
    inicioData.setUTCDate(inicioData.getUTCDate() - (dias - 1));
    setPeriodo({ inicio: inicioData.toISOString().slice(0, 10), fim });
  };

  const aplicarFiltros = event => {
    event.preventDefault();
    setData(null);
    setFiltros({ ...periodo, bairroId, categoriaId });
  };

  const exportarPDF = async () => {
    if (!data) return;
    setExportando('pdf');
    try {
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const cards = [
        ['Total', data.indicadores.total],
        ['Pendentes', data.indicadores.pendentes],
        ['Urgentes', data.indicadores.urgentes],
        ['Em análise', data.indicadores.em_analise],
        ['Resolvidos', data.indicadores.resolvidos],
        ['Taxa de resolução', `${data.indicadores.taxaResolucao}%`],
      ];
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(19);
      pdf.text('CityOn | Dashboard de gestão da cidade', 15, 15);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.text(`Período: ${formatDate(data.periodo.inicio)} a ${formatDate(data.periodo.fim)}  ·  Atualizado em ${new Date(data.atualizadoEm).toLocaleString('pt-BR')}`, 15, 22);
      const filtrosAtivos = [data.filtros.bairro, data.filtros.categoria].filter(Boolean);
      pdf.text(`Filtros: ${filtrosAtivos.length ? filtrosAtivos.join(' · ') : 'Todos os bairros e categorias'}`, 15, 28);

      const cardWidth = (pageWidth - 30 - 5 * 3) / 6;
      cards.forEach(([label, value], index) => {
        const x = 15 + index * (cardWidth + 3);
        pdf.setDrawColor(220, 228, 238);
        pdf.setFillColor(248, 250, 252);
        pdf.roundedRect(x, 34, cardWidth, 20, 2, 2, 'FD');
        pdf.setFontSize(8);
        pdf.setTextColor(71, 85, 105);
        pdf.text(String(label), x + 3, 41);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(13);
        pdf.setTextColor(15, 23, 42);
        pdf.text(String(value), x + 3, 50);
        pdf.setFont('helvetica', 'normal');
      });

      const chartData = getChartData(data);
      const drawBars = (chart, x, y, width, height) => {
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(11);
        pdf.setTextColor(15, 23, 42);
        pdf.text(chart.title, x, y);
        const entries = chart.values.slice(0, 8);
        const max = Math.max(1, ...entries.map(item => item.value));
        const rowHeight = (height - 9) / Math.max(entries.length, 1);
        entries.forEach((item, index) => {
          const rowY = y + 7 + index * rowHeight;
          const label = item.label.length > 19 ? `${item.label.slice(0, 17)}…` : item.label;
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(7);
          pdf.setTextColor(71, 85, 105);
          pdf.text(label, x, rowY + 3);
          const barX = x + width * 0.42;
          const barWidth = (Number(item.value) / max) * width * 0.43;
          pdf.setFillColor(37, 99, 235);
          pdf.roundedRect(barX, rowY, Math.max(barWidth, item.value ? 1 : 0), 3.5, 1, 1, 'F');
          pdf.setTextColor(15, 23, 42);
          pdf.text(String(item.value), x + width * 0.88, rowY + 3);
        });
        if (!entries.length) {
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(8);
          pdf.text('Sem ocorrências no período.', x, y + 12);
        }
      };
      const drawTrend = (chart, x, y, width, height) => {
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(11);
        pdf.setTextColor(15, 23, 42);
        pdf.text(chart.title, x, y);
        const values = chart.values;
        if (!values.length) {
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(8);
          pdf.text('Sem ocorrências no período.', x, y + 12);
          return;
        }
        const left = x + 5;
        const top = y + 9;
        const graphWidth = width - 10;
        const graphHeight = height - 18;
        const max = Math.max(1, ...values.map(item => Number(item.value)));
        const points = values.map((item, index) => ({
          x: left + (values.length > 1 ? index / (values.length - 1) : 0.5) * graphWidth,
          y: top + graphHeight - (Number(item.value) / max) * graphHeight,
        }));
        pdf.setDrawColor(37, 99, 235);
        pdf.setLineWidth(0.7);
        for (let index = 1; index < points.length; index += 1) {
          pdf.line(points[index - 1].x, points[index - 1].y, points[index].x, points[index].y);
        }
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(7);
        pdf.setTextColor(71, 85, 105);
        pdf.text(formatDate(values[0].date), left, top + graphHeight + 6);
        pdf.text(formatDate(values[values.length - 1].date), left + graphWidth, top + graphHeight + 6, { align: 'right' });
      };

      drawBars(chartData[0], 15, 64, 128, 55);
      drawBars(chartData[1], 154, 64, 128, 55);
      drawBars(chartData[2], 15, 132, 128, 55);
      drawTrend(chartData[3], 154, 132, 128, 55);
      pdf.setFontSize(7);
      pdf.setTextColor(100, 116, 139);
      pdf.text(`Participantes no período: ${data.indicadores.participantes}  ·  Relatório gerado em ${new Date().toLocaleString('pt-BR')}`, 15, 198);
      pdf.save(`cityon-dashboard-${data.periodo.inicio}-${data.periodo.fim}.pdf`);
    } catch (error) {
      setErro(error.message || 'Não foi possível exportar o PDF.');
    } finally {
      setExportando('');
    }
  };

  const exportarExcel = async () => {
    if (!data) return;
    setExportando('excel');
    try {
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'CityOn';
      workbook.created = new Date();
      const resumo = workbook.addWorksheet('Resumo');
      resumo.columns = [{ width: 30 }, { width: 28 }];
      resumo.addRows([
        ['Dashboard de gestão da cidade'],
        ['Período', `${formatDate(data.periodo.inicio)} a ${formatDate(data.periodo.fim)}`],
        ['Bairro', data.filtros.bairro || 'Todos'],
        ['Categoria', data.filtros.categoria || 'Todas'],
        ['Atualizado em', new Date(data.atualizadoEm).toLocaleString('pt-BR')],
        [],
        ['Indicador', 'Valor'],
        ['Ocorrências registradas', data.indicadores.total],
        ['Pendentes', data.indicadores.pendentes],
        ['Urgentes', data.indicadores.urgentes],
        ['Em análise', data.indicadores.em_analise],
        ['Resolvidas', data.indicadores.resolvidos],
        ['Taxa de resolução (%)', data.indicadores.taxaResolucao],
        ['Participantes', data.indicadores.participantes],
      ]);
      resumo.getRow(1).font = { bold: true, size: 16, color: { argb: 'FF173B80' } };
      resumo.getRow(7).font = { bold: true, color: { argb: 'FFFFFFFF' } };
      resumo.getRow(7).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF244A9A' } };

      const chartData = getChartData(data);
      chartData.forEach(chart => {
        const sheet = workbook.addWorksheet(chart.name);
        sheet.columns = [{ header: chart.line ? 'Data' : chart.name === 'Categorias' ? 'Categoria' : chart.name === 'Bairros' ? 'Bairro' : 'Status', key: 'label', width: 28 }, { header: 'Ocorrências', key: 'value', width: 18 }];
        sheet.addRows(chart.values);
        sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
        sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF244A9A' } };
      });

      const graficos = workbook.addWorksheet('Gráficos');
      graficos.columns = [{ width: 16 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 16 }];
      graficos.addRow(['Gráficos do dashboard']);
      graficos.addRow([`Período: ${formatDate(data.periodo.inicio)} a ${formatDate(data.periodo.fim)}`]);
      graficos.getRow(1).font = { bold: true, size: 16, color: { argb: 'FF173B80' } };
      for (let index = 0; index < chartData.length; index += 1) {
        const chart = chartData[index];
        const imageId = workbook.addImage({
          base64: await svgToPng(chartSvg(chart.title, chart.values, chart.line)),
          extension: 'png',
        });
        graficos.addImage(imageId, {
          tl: { col: 0, row: 3 + index * 23 },
          ext: { width: 760, height: 320 },
        });
      }

      const buffer = await workbook.xlsx.writeBuffer();
      saveBlob(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
        `cityon-dashboard-${data.periodo.inicio}-${data.periodo.fim}.xlsx`);
    } catch (error) {
      setErro(error.message || 'Não foi possível exportar o Excel.');
    } finally {
      setExportando('');
    }
  };

  const aplicarValores = (items, key = 'total') => items.map(item => ({ label: item.nome, value: item[key] }));
  const periodoExibido = data?.periodo;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[.2em] text-brand">Gestão urbana</p>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Dashboard da cidade</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">Indicadores atualizados para acompanhar as demandas e apoiar a tomada de decisão.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-outline" onClick={exportarPDF} disabled={!data || carregando || Boolean(exportando)}>
            <i aria-hidden="true" className="fa-solid fa-file-pdf mr-2" />{exportando === 'pdf' ? 'Gerando PDF…' : 'Exportar PDF'}
          </button>
          <button type="button" className="btn-primary" onClick={exportarExcel} disabled={!data || carregando || Boolean(exportando)}>
            <i aria-hidden="true" className="fa-solid fa-file-excel mr-2" />{exportando === 'excel' ? 'Gerando Excel…' : 'Exportar Excel'}
          </button>
        </div>
      </header>

      <form onSubmit={aplicarFiltros} className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto_auto] lg:items-end">
          <label className="label mb-0">Data inicial
            <input className="input mt-1.5" type="date" required value={periodo.inicio} max={periodo.fim} onChange={event => setPeriodo(current => ({ ...current, inicio: event.target.value }))} />
          </label>
          <label className="label mb-0">Data final
            <input className="input mt-1.5" type="date" required value={periodo.fim} min={periodo.inicio} max={localIsoDate(new Date())} onChange={event => setPeriodo(current => ({ ...current, fim: event.target.value }))} />
          </label>
          <label className="label mb-0">Bairro
            <select className="input mt-1.5" name="bairro" value={bairroId} onChange={event => setBairroId(event.target.value)}>
              <option value="">Todos os bairros</option>
              {(data?.opcoes.bairros || []).map(bairro => <option key={bairro.id} value={bairro.id}>{bairro.nome}</option>)}
            </select>
          </label>
          <label className="label mb-0">Categoria
            <select className="input mt-1.5" name="categoria" value={categoriaId} onChange={event => setCategoriaId(event.target.value)}>
              <option value="">Todas as categorias</option>
              {(data?.opcoes.categorias || []).map(categoria => <option key={categoria.id} value={categoria.id}>{categoria.nome}</option>)}
            </select>
          </label>
          <button className="btn-primary min-h-11" type="submit" disabled={carregando}><i aria-hidden="true" className="fa-solid fa-filter mr-2" />Aplicar filtros</button>
          <button className="btn-outline min-h-11" type="button" onClick={() => { const novoPeriodo = initialPeriod(); setPeriodo(novoPeriodo); setData(null); setBairroId(''); setCategoriaId(''); setFiltros({ ...novoPeriodo, bairroId: '', categoriaId: '' }); }} disabled={carregando}>Limpar</button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>Atalhos:</span>
          {[7, 30, 90].map(dias => <button key={dias} type="button" className="rounded-full border border-slate-300 px-3 py-1 hover:border-brand hover:text-brand dark:border-slate-600" onClick={() => aplicarPreset(dias)}>{dias} dias</button>)}
          <span className="ml-auto flex items-center gap-1.5" aria-live="polite">
            <i aria-hidden="true" className={`fa-solid ${carregando ? 'fa-circle-notch fa-spin' : 'fa-clock'}`} />
            {carregando ? 'Atualizando dados…' : data ? `Última atualização: ${new Date(data.atualizadoEm).toLocaleString('pt-BR')}` : 'Dados indisponíveis'}
            {data && <button type="button" className="ml-1 font-semibold text-brand hover:underline" aria-label="Atualizar dados do dashboard" onClick={() => setAtualizacao(value => value + 1)}>Atualizar</button>}
          </span>
        </div>
      </form>

      {erro && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{erro} <button type="button" className="ml-2 font-semibold underline" onClick={() => setAtualizacao(value => value + 1)}>Tentar novamente</button></div>}
      {carregando && !data && <div role="status" aria-live="polite" className="flex h-56 items-center justify-center gap-3 text-slate-600"><i aria-hidden="true" className="fa-solid fa-circle-notch fa-spin text-2xl text-brand" />Carregando indicadores da cidade…</div>}
      {data && (
        <>
          <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
            <h2 className="font-semibold uppercase tracking-wider">Resumo executivo</h2>
            <span>Período: {formatDate(periodoExibido.inicio)} – {formatDate(periodoExibido.fim)}</span>
          </div>
          <section aria-label="Indicadores do período selecionado" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {[
              ['Ocorrências', data.indicadores.total, 'fa-clipboard-list', 'text-blue-700 bg-blue-50'],
              ['Pendentes', data.indicadores.pendentes, 'fa-hourglass-half', 'text-amber-700 bg-amber-50'],
              ['Urgentes', data.indicadores.urgentes, 'fa-triangle-exclamation', 'text-red-700 bg-red-50'],
              ['Em análise', data.indicadores.em_analise, 'fa-magnifying-glass', 'text-indigo-700 bg-indigo-50'],
              ['Resolvidas', data.indicadores.resolvidos, 'fa-circle-check', 'text-emerald-700 bg-emerald-50'],
              ['Taxa de resolução', `${data.indicadores.taxaResolucao}%`, 'fa-chart-pie', 'text-teal-700 bg-teal-50'],
            ].map(([label, value, icon, style]) => (
              <article key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                <span className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${style}`}><i aria-hidden="true" className={`fa-solid ${icon}`} /></span>
                <p className="text-2xl font-bold tabular-nums text-slate-900">{numberFormat.format(value)}</p>
                <p className="mt-1 text-xs font-medium text-slate-600">{label}</p>
                <p className="mt-2 text-[11px] text-slate-500">{formatDate(periodoExibido.inicio)} – {formatDate(periodoExibido.fim)}</p>
              </article>
            ))}
          </section>

          <div className="mb-3 mt-8 flex flex-wrap items-end justify-between gap-2">
            <div><h2 className="text-lg font-bold text-slate-900">Acompanhamento operacional</h2><p className="mt-1 text-xs text-slate-500">Tendência, distribuição por tema e concentração por bairro.</p></div>
            <p className="text-xs text-slate-500">Participantes no período: <strong className="text-slate-800 dark:text-slate-200">{numberFormat.format(data.indicadores.participantes)}</strong></p>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <TrendChart values={data.tendencia} inicio={periodoExibido.inicio} fim={periodoExibido.fim} />
            <BarChart title="Ocorrências por categoria" values={aplicarValores(data.porCategoria)} inicio={periodoExibido.inicio} fim={periodoExibido.fim} color="bg-indigo-600" />
            <BarChart title="Ocorrências por status" values={aplicarValores(data.porStatus)} inicio={periodoExibido.inicio} fim={periodoExibido.fim} color="bg-emerald-600" />
            <BarChart title="Ocorrências por bairro" values={aplicarValores(data.porBairro)} inicio={periodoExibido.inicio} fim={periodoExibido.fim} color="bg-amber-500" />
          </div>
          {data.indicadores.total === 0 && (
            <div role="status" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              Não há ocorrências no período e com os filtros selecionados.
            </div>
          )}
          <p className="mt-4 text-right text-xs text-slate-500">Os indicadores e gráficos consideram exclusivamente registros não excluídos dentro do período e filtros selecionados.</p>
        </>
      )}
    </div>
  );
}
