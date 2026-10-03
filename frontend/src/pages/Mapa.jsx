import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import LeafletMap from '../components/LeafletMap';
import StatusBadge from '../components/StatusBadge';

const TABS = [
  { label: 'Todos',       value: '' },
  { label: <><i className="fa-solid fa-hourglass-half mr-1.5" />Pendente</>,   value: '1' },
  { label: <><i className="fa-solid fa-triangle-exclamation mr-1.5" />Urgente</>, value: '2' },
  { label: <><i className="fa-solid fa-magnifying-glass mr-1.5" />Em Análise</>, value: '3' },
  { label: <><i className="fa-solid fa-circle-check mr-1.5" />Resolvido</>, value: '4' },
];

export default function Mapa() {
  const [tab,        setTab]       = useState('');
  const [selected,   setSelected]  = useState(null);
  const [ocorrencias,setOcorrencias] = useState([]);
  const [loading,    setLoading]   = useState(true);
  const [listaExpandida, setListaExpandida] = useState(false);

  useEffect(() => {
    setLoading(true);
    setSelected(null);
    const params = tab ? `?status_id=${tab}&limit=200` : '?limit=200';
    api.get(`/ocorrencias${params}`)
      .then(r => setOcorrencias(r.data.dados ?? []))
      .finally(() => setLoading(false));
  }, [tab]);

  // Converte para formato esperado pelo LeafletMap
  const markers = ocorrencias
    .filter(o => o.latitude && o.longitude)
    .map(o => ({
      lat:       parseFloat(o.latitude),
      lng:       parseFloat(o.longitude),
      titulo:    o.titulo,
      status_id: o.status_id,
      status:    o.status,
      id:        o.id,
    }));

  const handleMarkerClick = (marker) => {
    const ocorrenciaSelecionada = ocorrencias.find(o => o.id === marker.id);
    if (ocorrenciaSelecionada) {
      setSelected(ocorrenciaSelecionada);
    }
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-64px)]" style={{ height: 'calc(100vh - 64px)' }}>
      {/* Tabs de filtro */}
      <div role="group" aria-label="Filtrar ocorrências por status" className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 px-4 flex gap-0.5 overflow-x-auto shrink-0">
        {TABS.map(t => (
          <button key={t.value}
            type="button"
            onClick={() => setTab(t.value)}
            aria-pressed={tab === t.value}
            className={`px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
              tab === t.value
                ? 'border-brand text-brand'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100'
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      <div className={`flex flex-col ${listaExpandida ? '' : 'md:flex-row'} flex-1 min-h-0`}>
        {/* Mapa */}
        {!listaExpandida && <div className={`relative h-[42vh] shrink-0 ${listaExpandida ? '' : 'md:h-auto md:flex-1'}`}>
          <LeafletMap
            markers={markers}
            onMarkerClick={handleMarkerClick}
            height="100%"
          />
          {loading && (
            <div className="absolute inset-0 bg-white/60 dark:bg-slate-900/70 flex items-center justify-center z-10">
              <span role="status" className="text-slate-500 dark:text-slate-300 text-sm flex items-center gap-2"><i aria-hidden="true" className="fa-solid fa-circle-notch fa-spin" /> Carregando ocorrências…</span>
            </div>
          )}
        </div>}

        {/* Sidebar */}
        <section aria-label="Lista de ocorrências" className={`w-full ${listaExpandida ? '' : 'md:w-80'} bg-white dark:bg-slate-900 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden ${listaExpandida ? 'flex-1 min-h-0' : 'flex-1 md:flex-none min-h-0'}`}>
          {selected ? (
            /* Detalhe rápido */
            <div className="p-4 overflow-y-auto">
              <button type="button" onClick={() => setSelected(null)}
                className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 mb-3">
                ← Voltar lista
              </button>
              {selected.imagens?.[0] && (
                <img src={selected.imagens[0].url} alt={`Imagem da ocorrência: ${selected.titulo}`}
                  className="w-full h-40 object-cover rounded-xl mb-3" />
              )}
              <StatusBadge nome={selected.status?.nome} />
              <h2 className="font-bold text-slate-900 dark:text-white mt-2 mb-1 text-sm">{selected.titulo}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {selected.categoria?.nome}
                {selected.bairro && <> · {selected.bairro.nome}</>}
              </p>
              {selected.descricao && (
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 line-clamp-3">{selected.descricao}</p>
              )}
              {selected.endereco && (
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-2 flex items-center gap-1"><i className="fa-solid fa-location-dot" /> {selected.endereco}</p>
              )}
              <Link to={`/ocorrencia/${selected.id}`}
                className="btn-outline text-sm w-full block text-center mt-4">
                Ver detalhes completos
              </Link>
            </div>
          ) : (
            /* Lista */
            <div className="flex flex-col h-full">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 font-medium">
                <p role="status" aria-live="polite">{loading ? 'Carregando ocorrências…' : `${ocorrencias.length} ocorrências encontradas.`}</p>
                <p className="mt-1">Selecione uma ocorrência na lista ou um marcador no mapa.</p>
                <button type="button" className="link-brand mt-2 underline" onClick={() => setListaExpandida(value => !value)}>
                  {listaExpandida ? 'Mostrar mapa' : 'Exibir somente a lista'}
                </button>
              </div>
              <div className="overflow-y-auto flex-1">
                {ocorrencias.map(o => (
                  <button key={o.id} type="button" onClick={() => setSelected(o)} aria-label={`${o.titulo}, status ${o.status?.nome || 'Não informado'}, ${o.categoria?.nome || 'sem categoria'}${o.bairro ? `, bairro ${o.bairro.nome}` : ''}`}
                    className="w-full text-left px-4 py-3 border-b border-slate-50 dark:border-slate-800 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900 dark:text-white line-clamp-1 flex-1">{o.titulo}</p>
                      <StatusBadge nome={o.status?.nome} />
                    </div>
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                      {o.categoria?.nome}
                      {o.bairro && <> · {o.bairro.nome}</>}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
