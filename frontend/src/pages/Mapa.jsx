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
      id:        o.id,
    }));

  const handleMarkerClick = (marker) => {
    const ocorrenciaSelecionada = ocorrencias.find(o => o.id === marker.id);
    if (ocorrenciaSelecionada) {
      setSelected(ocorrenciaSelecionada);
    }
  };

  return (
    <div className="flex flex-col" style={{ height: 'calc(100vh - 64px)' }}>
      {/* Tabs de filtro */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 px-4 flex gap-0.5 overflow-x-auto shrink-0">
        {TABS.map(t => (
          <button key={t.value}
            onClick={() => setTab(t.value)}
            className={`px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
              tab === t.value
                ? 'border-brand text-brand'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100'
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col md:flex-row flex-1 overflow-hidden">
        {/* Mapa */}
        <div className="relative h-[42vh] shrink-0 md:h-auto md:flex-1">
          <LeafletMap
            markers={markers}
            onMarkerClick={handleMarkerClick}
            height="100%"
          />
          {loading && (
            <div className="absolute inset-0 bg-white/60 dark:bg-slate-900/70 flex items-center justify-center z-10">
              <span className="text-slate-500 dark:text-slate-300 text-sm flex items-center gap-2"><i className="fa-solid fa-circle-notch fa-spin" /> Carregando…</span>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="w-full md:w-80 bg-white dark:bg-slate-900 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden flex-1 md:flex-none min-h-0">
          {selected ? (
            /* Detalhe rápido */
            <div className="p-4 overflow-y-auto">
              <button onClick={() => setSelected(null)}
                className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 mb-3">
                ← Voltar lista
              </button>
              {selected.imagens?.[0] && (
                <img src={selected.imagens[0].url} alt=""
                  className="w-full h-40 object-cover rounded-xl mb-3" />
              )}
              <StatusBadge nome={selected.status?.nome} />
              <h3 className="font-bold text-slate-900 dark:text-white mt-2 mb-1 text-sm">{selected.titulo}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {selected.categoria?.icone} {selected.categoria?.nome}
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
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 font-medium">
                {ocorrencias.length} ocorrências · clique no mapa ou na lista
              </div>
              <div className="overflow-y-auto flex-1">
                {ocorrencias.slice(0, 50).map(o => (
                  <button key={o.id} onClick={() => setSelected(o)}
                    className="w-full text-left px-4 py-3 border-b border-slate-50 dark:border-slate-800 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900 dark:text-white line-clamp-1 flex-1">{o.titulo}</p>
                      <StatusBadge nome={o.status?.nome} />
                    </div>
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                      {o.categoria?.icone} {o.categoria?.nome}
                      {o.bairro && <> · {o.bairro.nome}</>}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
