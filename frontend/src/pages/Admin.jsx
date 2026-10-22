import { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import StatusBadge from '../components/StatusBadge';
import StatCard from '../components/StatCard';
import AccessibleDialog from '../components/AccessibleDialog';
import { useAuth } from '../contexts/AuthContext';

const STATUS_LIST = [
  { id: 1, nome: 'Pendente' },
  { id: 2, nome: 'Urgente' },
  { id: 3, nome: 'Em Analise' },
  { id: 4, nome: 'Resolvido' },
];

const ABAS = ['ocorrencias', 'usuarios', 'auditoria'];

export default function Admin() {
  const { user: usuarioAtual, isSuperAdmin } = useAuth();
  const [aba, setAba] = useState('ocorrencias');
  const [stats, setStats] = useState(null);
  const [chamadosExclusao, setChamadosExclusao] = useState([]);
  const [loadingChamados, setLoadingChamados] = useState(false);

  // ── Ocorrências ──
  const [ocorrencias,   setOcorrencias]   = useState([]);
  const [totalOc,       setTotalOc]       = useState(0);
  const [pageOc,        setPageOc]        = useState(1);
  const [q,             setQ]             = useState('');
  const [statusFiltro,  setStatusFiltro]  = useState('');
  const [incDeletadas,  setIncDeletadas]  = useState(false);
  const [loadingOc,     setLoadingOc]     = useState(true);
  const [exportando,    setExportando]    = useState(false);
  const [imagemAmpliada, setImagemAmpliada] = useState(null);

  // Modal de status
  const [modalStatus,   setModalStatus]   = useState(null);
  const [novoStatus,    setNovoStatus]    = useState('');
  const [observacao,    setObservacao]    = useState('');
  const [savingStatus,  setSavingStatus]  = useState(false);

  // Modal de edição
  const [modalEdit,     setModalEdit]     = useState(null);
  const [formEdit,      setFormEdit]      = useState({});
  const [savingEdit,    setSavingEdit]    = useState(false);
  const [categorias,    setCategorias]    = useState([]);
  const [bairros,       setBairros]       = useState([]);

  // ── Usuários ──
  const [usuarios,      setUsuarios]      = useState([]);
  const [totalUs,       setTotalUs]       = useState(0);
  const [pageUs,        setPageUs]        = useState(1);
  const [qUs,           setQUs]           = useState('');
  const [loadingUs,     setLoadingUs]     = useState(false);

  // ── Auditoria ──
  const [auditoria,     setAuditoria]     = useState([]);
  const [totalAu,       setTotalAu]       = useState(0);
  const [pageAu,        setPageAu]        = useState(1);
  const [filtroSucesso, setFiltroSucesso] = useState('');
  const [loadingAu,     setLoadingAu]     = useState(false);

  // Carrega stats e listas auxiliares
  useEffect(() => {
    api.get('/admin/stats').then(r => setStats(r.data));
    api.get('/admin/categorias').then(r => setCategorias(r.data));
    api.get('/admin/bairros').then(r => setBairros(r.data));
  }, []);

  // Carrega ocorrências
  useEffect(() => {
    setLoadingOc(true);
    const params = new URLSearchParams({ page: pageOc, limit: 15 });
    if (q)            params.set('q', q);
    if (statusFiltro) params.set('status_id', statusFiltro);
    if (incDeletadas) params.set('incluir_deletadas', 'true');
    api.get(`/admin/ocorrencias?${params}`)
      .then(r => { setOcorrencias(r.data.dados ?? []); setTotalOc(r.data.total ?? 0); })
      .finally(() => setLoadingOc(false));
  }, [pageOc, q, statusFiltro, incDeletadas]);

  // Carrega usuários
  useEffect(() => {
    if (aba !== 'usuarios') return;
    setLoadingUs(true);
    const params = new URLSearchParams({ page: pageUs, limit: 15 });
    if (qUs) params.set('q', qUs);
    api.get(`/admin/usuarios?${params}`)
      .then(r => { setUsuarios(r.data.dados ?? []); setTotalUs(r.data.total ?? 0); })
      .finally(() => setLoadingUs(false));
  }, [aba, pageUs, qUs]);

  // Carrega auditoria
  useEffect(() => {
    if (aba !== 'auditoria') return;
    setLoadingAu(true);
    const params = new URLSearchParams({ page: pageAu, limit: 30 });
    if (filtroSucesso !== '') params.set('sucesso', filtroSucesso);
    api.get(`/admin/auditoria-login?${params}`)
      .then(r => { setAuditoria(r.data.dados ?? []); setTotalAu(r.data.total ?? 0); })
      .finally(() => setLoadingAu(false));
  }, [aba, pageAu, filtroSucesso]);

  useEffect(() => {
    if (aba !== 'chamados' || !isSuperAdmin) return;
    setLoadingChamados(true);
    api.get('/admin/chamados-exclusao')
      .then(r => setChamadosExclusao(r.data ?? []))
      .catch(() => setChamadosExclusao([]))
      .finally(() => setLoadingChamados(false));
  }, [aba, isSuperAdmin]);

  const exportarOcorrencias = useCallback(async (tipo) => {
    try {
      setExportando(true);
      const params = new URLSearchParams({ page: 1, limit: 5000 });
      if (q) params.set('q', q);
      if (statusFiltro) params.set('status_id', statusFiltro);
      if (incDeletadas) params.set('incluir_deletadas', 'true');

      const { data } = await api.get(`/admin/ocorrencias?${params}`);
      const lista = data.dados ?? [];

      if (!lista.length) {
        alert('Não há ocorrências para exportar com os filtros atuais.');
        return;
      }

      const imagens = [];
      for (let inicio = 0; inicio < lista.length; inicio += 6) {
        const lote = await Promise.all(lista.slice(inicio, inicio + 6).map(async ocorrencia => {
          const url = ocorrencia.imagens?.[0]?.url;
          if (!url) return null;

          try {
            const resposta = await fetch(url);
            if (!resposta.ok) throw new Error(`Falha HTTP ${resposta.status}`);
            const bitmap = await createImageBitmap(await resposta.blob());
            try {
              const escala = Math.min(1, 320 / bitmap.width, 220 / bitmap.height);
              const canvas = document.createElement('canvas');
              canvas.width = Math.max(1, Math.round(bitmap.width * escala));
              canvas.height = Math.max(1, Math.round(bitmap.height * escala));
              const contexto = canvas.getContext('2d');
              if (!contexto) throw new Error('Não foi possível preparar a miniatura da imagem.');
              contexto.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
              return { url, data: canvas.toDataURL('image/png'), ratio: canvas.width / canvas.height };
            } finally {
              bitmap.close();
            }
          } catch (error) {
            console.error(`Falha ao carregar imagem da ocorrência #${ocorrencia.id}.`, error);
            return { url, error };
          }
        }));
        imagens.push(...lote);
      }

      const imagensComFalha = imagens.filter(imagem => imagem?.error).length;
      const linhas = lista.map(o => ({
        ID: o.id,
        Título: o.titulo || '',
        Categoria: o.categoria?.nome || '',
        Bairro: o.bairro?.nome || '',
        Usuário: o.usuario?.nome || '',
        Status: o.status?.nome || '',
        Endereço: o.endereco || '',
        'Data de criação': new Date(o.criado_em).toLocaleDateString('pt-BR'),
        Deletada: o.deletado_em ? 'Sim' : 'Não',
        Imagem: o.imagens?.[0]?.url ? 'Abrir imagem' : 'Sem imagem',
      }));

      if (tipo === 'excel') {
        const ExcelJS = await import('exceljs');
        const workbook = new ExcelJS.Workbook();
        const planilha = workbook.addWorksheet('Ocorrências');
        planilha.columns = [
          { header: 'ID', key: 'ID', width: 9 },
          { header: 'Imagem', key: 'Imagem', width: 18 },
          { header: 'Título', key: 'Título', width: 32 },
          { header: 'Categoria', key: 'Categoria', width: 20 },
          { header: 'Bairro', key: 'Bairro', width: 20 },
          { header: 'Usuário', key: 'Usuário', width: 24 },
          { header: 'Status', key: 'Status', width: 17 },
          { header: 'Endereço', key: 'Endereço', width: 32 },
          { header: 'Data de criação', key: 'Data de criação', width: 18 },
          { header: 'Deletada', key: 'Deletada', width: 12 },
          
        ];
        planilha.getRow(1).font = { bold: true };

        lista.forEach((ocorrencia, index) => {
          const linha = planilha.addRow(linhas[index]);
          linha.height = 48;
          const imagem = imagens[index];
          if (imagem?.data) {
            const imageId = workbook.addImage({
              base64: imagem.data,
              extension: 'png',
            });
            const largura = Math.min(96, 48 * imagem.ratio);
            const altura = largura / imagem.ratio;
            planilha.addImage(imageId, {
              tl: { col: 1, row: linha.number - 1 },
              ext: { width: largura, height: altura },
              editAs: 'oneCell',
            });
            linha.getCell('Imagem').value = '';
          } else if (imagem?.url) {
            linha.getCell('Imagem').value = {
              text: 'Abrir imagem',
              hyperlink: imagem.url,
            };
          } else {
            linha.getCell('Imagem').value = 'Sem imagem';
          }
        });

        const arquivo = await workbook.xlsx.writeBuffer();
        const url = URL.createObjectURL(new Blob([arquivo], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }));
        const link = document.createElement('a');
        link.href = url;
        link.download = `ocorrencias-${new Date().toISOString().slice(0, 10)}.xlsx`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 0);
        if (imagensComFalha) {
          alert(`Não foi possível incorporar ${imagensComFalha} imagem(ns); foram incluídos links para acessá-las.`);
        }
        return;
      }

      const [{ jsPDF }, { default: autoTable }] = await Promise.all([
        import('jspdf'),
        import('jspdf-autotable'),
      ]);
      const doc = new jsPDF({ orientation: 'landscape' });
      doc.setFontSize(16);
      doc.text('CityOn - Ocorrências', 14, 18);
      doc.setFontSize(10);
      doc.text(`Total exportado: ${linhas.length} registros`, 14, 26);

      autoTable(doc, {
        startY: 32,
        head: [['ID','Imagem', 'Título', 'Categoria', 'Bairro', 'Usuário', 'Status', 'Endereço', 'Data de criação', 'Deletada' ]],
        body: linhas.map((linha, index) => [
          linha.ID,
          imagens[index]?.data ? '' : linha.Imagem,
          linha.Título,
          linha.Categoria,
          linha.Bairro,
          linha.Usuário,
          linha.Status,
          linha.Endereço,
          linha['Data de criação'],
          linha.Deletada,
          
        ]),
        styles: { fontSize: 6, cellPadding: 2, minCellHeight: 20, overflow: 'linebreak' },
        headStyles: { fillColor: [37, 99, 235], textColor: 255 },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        margin: { left: 12, right: 12 },
        columnStyles: {
          0: { cellWidth: 10 },
          1: { cellWidth: 32 },
          2: { cellWidth: 21 },
          3: { cellWidth: 20 },
          4: { cellWidth: 26 },
          5: { cellWidth: 20 },
          6: { cellWidth: 38 },
          7: { cellWidth: 21 },
          8: { cellWidth: 14 },
          9: { cellWidth: 24 },
        },
        didDrawCell: data => {
          if (data.section !== 'body' || data.column.index !== 1) return;
          const imagem = imagens[data.row.index];
          if (imagem?.data) {
            const maxWidth = data.cell.width - 4;
            const maxHeight = data.cell.height - 4;
            const largura = Math.min(maxWidth, maxHeight * imagem.ratio);
            const altura = largura / imagem.ratio;
            doc.addImage(
              imagem.data,
              'PNG',
              data.cell.x + (data.cell.width - largura) / 2,
              data.cell.y + (data.cell.height - altura) / 2,
              largura,
              altura,
            );
          } else if (imagem?.url) {
            doc.link(data.cell.x, data.cell.y, data.cell.width, data.cell.height, { url: imagem.url });
          }
        },
      });

      doc.save(`ocorrencias-${new Date().toISOString().slice(0, 10)}.pdf`);
      if (imagensComFalha) {
        alert(`Não foi possível incorporar ${imagensComFalha} imagem(ns); foram incluídos links para acessá-las.`);
      }
    } catch (error) {
      console.error('Falha ao exportar ocorrências.', error);
      alert(error.response?.data?.erro || 'Erro ao exportar os dados.');
    } finally {
      setExportando(false);
    }
  }, [incDeletadas, q, statusFiltro]);

  // ── Ações de ocorrências ──
  const abrirModalStatus = (o) => {
    setModalStatus(o);
    setNovoStatus(String(o.status_id));
    setObservacao('');
  };

  const salvarStatus = async () => {
    if (!modalStatus) return;
    setSavingStatus(true);
    try {
      await api.patch(`/admin/ocorrencias/${modalStatus.id}/status`, {
        status_id: Number(novoStatus), observacao,
      });
      setModalStatus(null);
      setOcorrencias(prev => prev.map(o =>
        o.id === modalStatus.id
          ? { ...o, status_id: Number(novoStatus), status: STATUS_LIST.find(s => s.id === Number(novoStatus)) }
          : o
      ));
      api.get('/admin/stats').then(r => setStats(r.data));
    } catch (e) {
      alert(e.response?.data?.erro ?? 'Erro ao atualizar.');
    } finally { setSavingStatus(false); }
  };

  const abrirModalEdit = (o) => {
    if (!isSuperAdmin) {
      alert('A edição da ocorrência é restrita ao administrador do sistema. Abra um chamado para solicitar a ação.');
      return;
    }
    setModalEdit(o);
    setFormEdit({
      titulo:       o.titulo || '',
      descricao:    o.descricao || '',
      endereco:     o.endereco || '',
      categoria_id: String(o.categoria_id || ''),
      bairro_id:    String(o.bairro_id || ''),
    });
  };

  const salvarEdicao = async () => {
    if (!modalEdit) return;
    if (!isSuperAdmin) {
      alert('Só o administrador do sistema pode editar a ocorrência.');
      return;
    }
    setSavingEdit(true);
    try {
      const { data } = await api.patch(`/admin/ocorrencias/${modalEdit.id}`, formEdit);
      setModalEdit(null);
      setOcorrencias(prev => prev.map(o => o.id === data.id ? data : o));
    } catch (e) {
      alert(e.response?.data?.erro ?? 'Erro ao editar.');
    } finally { setSavingEdit(false); }
  };

  const solicitarExclusao = async (o) => {
    const motivo = window.prompt('Descreva o motivo da solicitação de exclusão desta ocorrência:');
    if (!motivo || !motivo.trim()) return;

    try {
      await api.post(`/admin/ocorrencias/${o.id}/chamado-exclusao`, { motivo: motivo.trim() });
      alert('Chamado aberto para o administrador do sistema analisar a exclusão.');
    } catch (e) {
      alert(e.response?.data?.erro ?? 'Erro ao abrir o chamado.');
    }
  };

  const deletarOcorrencia = async (id) => {
    if (!isSuperAdmin) {
      alert('A exclusão da ocorrência precisa ser solicitada ao administrador do sistema.');
      return;
    }
    if (!confirm('Confirma a exclusão desta ocorrência?')) return;
    await api.delete(`/admin/ocorrencias/${id}`);
    setOcorrencias(prev => prev.filter(o => o.id !== id));
    setTotalOc(t => t - 1);
    api.get('/admin/stats').then(r => setStats(r.data));
  };

  const alterarPapel = async (id, papelAtual) => {
    let novo = 'admin';
    if (papelAtual === 'cidadao') novo = 'admin';
    else if (papelAtual === 'admin') novo = confirm('Promover este usuário para "Administrador do Sistema"?') ? 'super_admin' : 'cidadao';
    else if (papelAtual === 'super_admin') novo = confirm('Rebaixar este usuário para "Admin de status"?') ? 'admin' : 'cidadao';

    if (!confirm(`Alterar papel para "${novo}"?`)) return;
    await api.patch(`/admin/usuarios/${id}/papel`, { papel: novo });
    setUsuarios(prev => prev.map(u => u.id === id ? { ...u, papel: novo } : u));
  };

  const avaliarChamado = async (id, status) => {
    if (!confirm(status === 'aprovado' ? 'Aprovar esta exclusão?' : 'Rejeitar este chamado?')) return;

    try {
      await api.patch(`/admin/chamados-exclusao/${id}/status`, { status });
      setChamadosExclusao(prev => prev.map(ch => ch.id === id ? { ...ch, status } : ch));
      if (status === 'aprovado') {
        setOcorrencias(prev => prev.filter(o => o.id !== (chamadosExclusao.find(c => c.id === id)?.ocorrencia?.id ?? null)));
      }
      api.get('/admin/stats').then(r => setStats(r.data));
    } catch (e) {
      alert(e.response?.data?.erro ?? 'Erro ao avaliar chamado.');
    }
  };

  const Paginacao = ({ page, total, limit = 15, onChange }) => (
    <nav aria-label="Paginação de resultados" className="px-4 py-3 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between text-sm text-slate-600 dark:text-slate-300">
      <span>{total} registros</span>
      <div className="flex gap-2">
        <button type="button" disabled={page === 1} onClick={() => onChange(page - 1)} aria-label="Ir para a página anterior"
          className="flex items-center gap-1.5 px-3 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800">
          <i className="fa-solid fa-chevron-left text-xs" /> Anterior
          </button>
        <span className="px-3 py-1">Página {page}</span>
        <button type="button" disabled={page * limit >= total} onClick={() => onChange(page + 1)} aria-label="Ir para a próxima página"
          className="flex items-center gap-1.5 px-3 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800">
          Próxima <i className="fa-solid fa-chevron-right text-xs" />
          </button>
      </div>
    </nav>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-1">Painel Administrativo</h1>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-8">Gerencie ocorrências, usuários e auditoria.</p>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3 mb-8">
          <StatCard label="Total"      value={stats.total}      icon={<i className="fa-solid fa-clipboard-list" />} color="blue" />
          <StatCard label="Pendentes"  value={stats.pendentes}  icon={<i className="fa-solid fa-hourglass-half" />} color="yellow" />
          <StatCard label="Urgentes"   value={stats.urgentes}   icon={<i className="fa-solid fa-triangle-exclamation" />} color="red" />
          <StatCard label="Em Análise" value={stats.analise}    icon={<i className="fa-solid fa-magnifying-glass" />} color="blue" />
          <StatCard label="Resolvidos" value={stats.resolvidos} icon={<i className="fa-solid fa-circle-check" />} color="green" />
          <StatCard label="Cidadãos"   value={stats.usuarios}   icon={<i className="fa-solid fa-users" />} color="slate" />
          <StatCard label="Deletadas"  value={stats.deletadas}  icon={<i className="fa-solid fa-trash-can" />} color="slate" />
        </div>
      )}

      {/* Abas */}
      <div role="group" aria-label="Seções administrativas" className="flex gap-1 border-b border-slate-200 dark:border-slate-700 mb-6 flex-wrap">
        {[
          { key: 'ocorrencias', label: <><i className="fa-solid fa-clipboard-list mr-1.5" />Ocorrências</> },
          ...(isSuperAdmin ? [{ key: 'chamados', label: <><i className="fa-solid fa-inbox mr-1.5" />Chamados de Exclusão</> }] : []),
          { key: 'usuarios',    label: <><i className="fa-solid fa-users mr-1.5" />Usuários</> },
          { key: 'auditoria',   label: <><i className="fa-solid fa-shield-halved mr-1.5" />Auditoria de Login</> },
        ].map(t => (  
          <button key={t.key} type="button" onClick={() => setAba(t.key)} aria-pressed={aba === t.key}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              aba === t.key ? 'border-brand text-brand' : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100'
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ── ABA OCORRÊNCIAS ── */}
      {aba === 'ocorrencias' && (
        <>
          <div className="card mb-4">
            <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
              <label className="sr-only" htmlFor="admin-occurrence-search">Buscar ocorrências por título ou endereço</label>
              <input id="admin-occurrence-search" className="input flex-1" placeholder="Buscar por título ou endereço…"
                value={q} onChange={e => { setQ(e.target.value); setPageOc(1); }} />
              <label className="sr-only" htmlFor="admin-status-filter">Filtrar ocorrências por status</label>
              <select id="admin-status-filter" className="input w-full lg:w-48"
                value={statusFiltro} onChange={e => { setStatusFiltro(e.target.value); setPageOc(1); }}>
                <option value="">Todos os status</option>
                {STATUS_LIST.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
              </select>
              <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 whitespace-nowrap cursor-pointer">
                <input type="checkbox" checked={incDeletadas}
                  onChange={e => { setIncDeletadas(e.target.checked); setPageOc(1); }}
                  className="rounded" />
                Incluir deletadas
              </label>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => exportarOcorrencias('excel')}
                  disabled={exportando}
                  className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
                >
                  <i className="fa-solid fa-file-excel" />
                  {exportando ? 'Exportando…' : 'Excel'}
                </button>
                <button
                  type="button"
                  onClick={() => exportarOcorrencias('pdf')}
                  disabled={exportando}
                  className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 disabled:opacity-50 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300 dark:hover:bg-blue-500/20"
                >
                  <i className="fa-solid fa-file-pdf" />
                  PDF
                </button>
              </div>
            </div>
          </div>

          <div className="card overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <caption className="sr-only">Ocorrências registradas e ações administrativas disponíveis</caption>
                <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    {['#', 'Imagem', 'Título', 'Categoria', 'Usuário', 'Data', 'Status', 'Ações'].map(h => (
                      <th key={h} scope="col" className="text-left px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {loadingOc ? (
                    <tr><td colSpan={8} className="text-center py-12 text-slate-400 dark:text-slate-500"><i className="fa-solid fa-circle-notch fa-spin mr-2" />Carregando…</td></tr>
                    ) : ocorrencias.length === 0 ? (
                    <tr><td colSpan={8} className="text-center py-12 text-slate-400 dark:text-slate-500">Nenhuma ocorrência encontrada.</td></tr>
                  ) : ocorrencias.map(o => (
                    <tr key={o.id} className={`hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors ${o.deletado_em ? 'opacity-50' : ''}`}>
                      <td className="px-4 py-3 text-slate-400 dark:text-slate-500 font-mono text-xs">#{o.id}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {o.imagens?.[0]?.url ? (
                          <button type="button"
                            onClick={() => setImagemAmpliada({ url: o.imagens[0].url, titulo: o.titulo })}
                            aria-label={`Ampliar imagem da ocorrência: ${o.titulo}`}
                            className="block rounded focus-visible:outline-offset-2">
                            <img src={o.imagens[0].url} alt={`Imagem da ocorrência: ${o.titulo}`}
                              className="h-12 w-16 rounded object-cover ring-1 ring-slate-200 dark:ring-slate-600" />
                          </button>
                          ) : (
                          <span className="text-xs text-slate-500 dark:text-slate-400">Sem imagem</span>
                       )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900 dark:text-white max-w-xs truncate">{o.titulo}</p>
                        {o.deletado_em && <span className="text-xs text-red-500">deletada</span>}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {o.categoria?.icone} {o.categoria?.nome}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">{o.usuario?.nome ?? '—'}</td>
                      <td className="px-4 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {new Date(o.criado_em).toLocaleDateString('pt-BR')}
                      </td>
                      <td className="px-4 py-3"><StatusBadge nome={o.status?.nome} /></td>      
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          {!o.deletado_em && (
                            <>
                              <button type="button" onClick={() => abrirModalStatus(o)} aria-label={`Alterar status da ocorrência: ${o.titulo}`}
                                className="text-xs bg-blue-50 dark:bg-blue-500/10 text-brand px-2 py-1 rounded hover:bg-brand hover:text-white transition-colors font-medium">
                                Status
                              </button>
                              {isSuperAdmin ? (
                                <>
                                  <button type="button" onClick={() => abrirModalEdit(o)} aria-label={`Editar ocorrência: ${o.titulo}`}
                                    className="text-xs bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 px-2 py-1 rounded hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors font-medium">
                                    Editar
                                  </button>
                                  <button type="button" onClick={() => deletarOcorrencia(o.id)} aria-label={`Excluir ocorrência: ${o.titulo}`}
                                    className="text-xs bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-300 px-2 py-1 rounded hover:bg-red-100 dark:hover:bg-red-500/20 transition-colors font-medium">
                                    Del
                                  </button>
                                </>
                              ) : (
                                <button type="button" onClick={() => solicitarExclusao(o)} aria-label={`Solicitar exclusão da ocorrência: ${o.titulo}`}
                                  className="text-xs bg-amber-100 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 px-2 py-1 rounded hover:bg-amber-200 dark:hover:bg-amber-500/20 transition-colors font-medium">
                                  Chamado
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Paginacao page={pageOc} total={totalOc} onChange={setPageOc} />
          </div>
        </>
      )}

      {/* ── ABA CHAMADOS DE EXCLUSÃO ── */}
      {isSuperAdmin && aba === 'chamados' && (
        <div className="card overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
            <caption className="sr-only">Solicitações de exclusão de ocorrências</caption>
              <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  {['#', 'Ocorrência', 'Solicitante', 'Motivo', 'Status', 'Data', 'Ações'].map(h => (
                    <th key={h} scope="col" className="text-left px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {loadingChamados ? (
                  <tr><td colSpan={7} className="text-center py-12 text-slate-400 dark:text-slate-500">Carregando…</td></tr>
                ) : chamadosExclusao.length === 0 ? (
                  <tr><td colSpan={7} className="text-center py-12 text-slate-400 dark:text-slate-500">Nenhum chamado pendente.</td></tr>
                ) : chamadosExclusao.map(ch => (
                  <tr key={ch.id} className="hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                    <td className="px-4 py-3 text-slate-400 dark:text-slate-500 font-mono text-xs">#{ch.id}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900 dark:text-white">{ch.ocorrencia?.titulo ?? `Ocorrência #${ch.ocorrencia_id}`}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">#{ch.ocorrencia_id}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-200">{ch.usuario?.nome ?? '—'}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300 max-w-md">{ch.motivo}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ring-1 ring-inset ${
                        ch.status === 'aprovado' ? 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30' : ch.status === 'rejeitado' ? 'bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/30' : 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30'
                      }`}>
                        {ch.status === 'aprovado' ? 'Aprovado' : ch.status === 'rejeitado' ? 'Rejeitado' : 'Pendente'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">{new Date(ch.criado_em).toLocaleString('pt-BR')}</td>
                    <td className="px-4 py-3">
                      {ch.status === 'aberto' ? (
                        <div className="flex gap-2">
                          <button type="button" onClick={() => avaliarChamado(ch.id, 'aprovado')} className="text-xs bg-green-100 dark:bg-green-500/10 text-green-700 dark:text-green-300 px-2 py-1 rounded hover:bg-green-200 dark:hover:bg-green-500/20 font-medium">Aprovar</button>
                          <button type="button" onClick={() => avaliarChamado(ch.id, 'rejeitado')} className="text-xs bg-red-100 dark:bg-red-500/10 text-red-700 dark:text-red-300 px-2 py-1 rounded hover:bg-red-200 dark:hover:bg-red-500/20 font-medium">Rejeitar</button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 dark:text-slate-500">Encerrado</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── ABA USUÁRIOS ── */}
      {aba === 'usuarios' && (
        <>
          <div className="card mb-4">
            <label className="sr-only" htmlFor="admin-user-search">Buscar usuários por nome ou e-mail</label>
            <input id="admin-user-search" className="input" placeholder="Buscar por nome ou e-mail…"
              value={qUs} onChange={e => { setQUs(e.target.value); setPageUs(1); }} />
          </div>

          <div className="card overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Usuários cadastrados e seus níveis de acesso</caption>
                <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    {['#', 'Nome', 'E-mail', 'Papel', 'Cadastro', 'Último acesso', 'IP', 'Ações'].map(h => (
                      <th key={h} scope="col" className="text-left px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                  {loadingUs ? (
                    <tr><td colSpan={8} className="text-center py-12 text-slate-400 dark:text-slate-500">Carregando…</td></tr>
                  ) : usuarios.map(u => (
                    <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                      <td className="px-4 py-3 text-slate-400 dark:text-slate-500 font-mono text-xs">#{u.id}</td>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{u.nome}</td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{u.email}</td>
                      <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded-full ring-1 ring-inset ${
                        u.papel === 'super_admin' ? 'bg-purple-50 text-purple-700 ring-purple-200 dark:bg-purple-500/10 dark:text-purple-300 dark:ring-purple-500/30' : u.papel === 'admin' ? 'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/30' : 'bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:ring-blue-500/30'
                        }`}>
                        {u.papel === 'super_admin'
                        ? <><i className="fa-solid fa-shield-halved" />Admin do Sistema</>
                        : u.papel === 'admin'
                        ? <><i className="fa-solid fa-puzzle-piece" />Admin</>
                        : <><i className="fa-solid fa-user" />Cidadão</>}
                        </span>
                      </td> 
                      <td className="px-4 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {new Date(u.criado_em).toLocaleDateString('pt-BR')}
                      </td>
                      <td className="px-4 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {u.ultimo_acesso
                          ? new Date(u.ultimo_acesso).toLocaleDateString('pt-BR')
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-400 dark:text-slate-500 font-mono text-xs">
                        {u.ultimo_ip || '—'}
                      </td>
                      <td className="px-4 py-3">
                      {isSuperAdmin && <button type="button" onClick={() => alterarPapel(u.id, u.papel)} aria-label={`${u.papel === 'super_admin' ? 'Rebaixar' : u.papel === 'admin' ? 'Promover' : 'Tornar administrador'} ${u.nome}`}
                        className="flex items-center gap-1.5 text-xs bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 px-2 py-1 rounded hover:bg-slate-200 dark:hover:bg-slate-600 font-medium transition-colors">
                        <i className={`fa-solid ${u.papel === 'super_admin' ? 'fa-arrow-down' : 'fa-arrow-up'}`} />
                        {u.papel === 'super_admin' ? 'Rebaixar' : u.papel === 'admin' ? 'Promover' : 'Tornar admin'}
                      </button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Paginacao page={pageUs} total={totalUs} onChange={setPageUs} />
          </div>
        </>
      )}

      {/* ── ABA AUDITORIA ── */}
      {aba === 'auditoria' && (
        <>
          <div className="card mb-4">
            <label className="sr-only" htmlFor="admin-login-filter">Filtrar tentativas de login</label>
            <select id="admin-login-filter" className="input w-48"
              value={filtroSucesso} onChange={e => { setFiltroSucesso(e.target.value); setPageAu(1); }}>
              <option value="">Todos os logins</option>
              <option value="true">Bem-sucedidos</option>
              <option value="false">Falhos</option>
            </select>
          </div>

          <div className="card overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Auditoria de tentativas de login</caption>
                <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    {['Data/Hora', 'E-mail', 'Resultado', 'IP', 'Navegador'].map(h => (
                      <th key={h} scope="col" className="text-left px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                  {loadingAu ? (
                    <tr><td colSpan={5} className="text-center py-12 text-slate-400 dark:text-slate-500">Carregando…</td></tr>
                  ) : auditoria.map(a => (
                    <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                      <td className="px-4 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap text-xs">
                        {new Date(a.criado_em).toLocaleString('pt-BR')}
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-200">{a.email}</td>
                      <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded-full ring-1 ring-inset ${
                        a.sucesso ? 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30' : 'bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/30'
                        }`}>
                        <i className={`fa-solid ${a.sucesso ? 'fa-circle-check' : 'fa-circle-xmark'}`} />
                        {a.sucesso ? 'Sucesso' : 'Falha'}
                      </span>
                      </td>
                      <td className="px-4 py-3 text-slate-400 dark:text-slate-500 font-mono text-xs">{a.ip || '—'}</td>
                      <td className="px-4 py-3 text-slate-400 dark:text-slate-500 text-xs max-w-xs truncate">
                        {a.user_agent || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Paginacao page={pageAu} total={totalAu} limit={30} onChange={setPageAu} />
          </div>
        </>
      )}

      {imagemAmpliada && (
        <AccessibleDialog className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
          labelledBy="admin-image-title" onDismiss={() => setImagemAmpliada(null)} closeOnBackdrop>
          <div className="relative max-w-5xl max-h-[90vh]">
            <h2 id="admin-image-title" className="sr-only">Imagem da ocorrência: {imagemAmpliada.titulo}</h2>
            <img src={imagemAmpliada.url} alt={`Imagem da ocorrência: ${imagemAmpliada.titulo}`}
              className="max-h-[85vh] max-w-full rounded-lg object-contain" />
            <button type="button" onClick={() => setImagemAmpliada(null)} aria-label="Fechar imagem ampliada"
              className="absolute -top-3 -right-3 h-9 w-9 rounded-full bg-white text-slate-900 shadow-lg hover:bg-slate-100">
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
        </AccessibleDialog>
      )}

      {/* ── Modal de Status ── */}
      {modalStatus && (
        <AccessibleDialog className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" labelledBy="admin-status-title" onDismiss={() => setModalStatus(null)}>
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md p-6">
            <h2 id="admin-status-title" className="font-bold text-slate-900 dark:text-white mb-1">Atualizar status</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-5 line-clamp-2">{modalStatus.titulo}</p>
            <div className="grid grid-cols-2 gap-2 mb-4">
              {STATUS_LIST.map(s => (
                <button key={s.id} type="button"
                  onClick={() => setNovoStatus(String(s.id))}
                  aria-pressed={novoStatus === String(s.id)}
                  className={`p-3 rounded-xl border-2 text-sm font-medium transition-all ${
                    novoStatus === String(s.id)
                      ? 'border-brand bg-blue-50 dark:bg-blue-500/10 text-brand'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}>
                  <StatusBadge nome={s.nome} />
                </button>
              ))}
            </div>
            <div className="mb-4">
              <label className="label" htmlFor="admin-status-note">Observação (opcional)</label>
              <textarea id="admin-status-note" className="input resize-none" rows={2} value={observacao}
                onChange={e => setObservacao(e.target.value)}
                placeholder="Motivo da mudança de status…" />
            </div>
            <div className="flex gap-3">
              <button onClick={() => setModalStatus(null)} className="btn-outline flex-1">Cancelar</button>
              <button onClick={salvarStatus} disabled={savingStatus} className="btn-primary flex-1">
                {savingStatus ? 'Salvando…' : 'Salvar'}
              </button>
            </div>
          </div>
        </AccessibleDialog>
      )}

      {/* ── Modal de Edição ── */}
      {modalEdit && (
        <AccessibleDialog className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" labelledBy="admin-edit-title" onDismiss={() => setModalEdit(null)}>
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
            <h2 id="admin-edit-title" className="font-bold text-slate-900 dark:text-white mb-4">Editar ocorrência #{modalEdit.id}</h2>
            <div className="space-y-4">
              <div>
                <label className="label" htmlFor="admin-edit-title-field">Título</label>
                <input id="admin-edit-title-field" className="input" value={formEdit.titulo}
                  onChange={e => setFormEdit(p => ({ ...p, titulo: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label" htmlFor="admin-edit-category">Categoria</label>
                  <select id="admin-edit-category" className="input" value={formEdit.categoria_id}
                    onChange={e => setFormEdit(p => ({ ...p, categoria_id: e.target.value }))}>
                    {categorias.map(c => <option key={c.id} value={c.id}>{c.icone} {c.nome}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="admin-edit-neighborhood">Bairro</label>
                  <select id="admin-edit-neighborhood" className="input" value={formEdit.bairro_id}
                    onChange={e => setFormEdit(p => ({ ...p, bairro_id: e.target.value }))}>
                    <option value="">Sem bairro</option>
                    {bairros.map(b => <option key={b.id} value={b.id}>{b.nome}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="label" htmlFor="admin-edit-address">Endereço</label>
                <input id="admin-edit-address" className="input" value={formEdit.endereco}
                  onChange={e => setFormEdit(p => ({ ...p, endereco: e.target.value }))} />
              </div>
              <div>
                <label className="label" htmlFor="admin-edit-description">Descrição</label>
                <textarea id="admin-edit-description" className="input resize-none" rows={3} value={formEdit.descricao}
                  onChange={e => setFormEdit(p => ({ ...p, descricao: e.target.value }))} />
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={() => setModalEdit(null)} className="btn-outline flex-1">Cancelar</button>
              <button onClick={salvarEdicao} disabled={savingEdit} className="btn-primary flex-1">
                {savingEdit ? 'Salvando…' : 'Salvar alterações'}
              </button>
            </div>
          </div>
        </AccessibleDialog>
      )}
    </div>
  );
}
