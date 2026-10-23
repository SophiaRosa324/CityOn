import { useEffect, useRef, useState } from 'react';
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
  const [focusMarkerId, setFocusMarkerId] = useState(null);
  const [ocorrencias,setOcorrencias] = useState([]);
  const [loading,    setLoading]   = useState(true);
  const [listaExpandida, setListaExpandida] = useState(false);
  const detalhesTituloRef = useRef(null);
  const listaTituloRef = useRef(null);
  const itemSelecionadoRef = useRef(null);
  const anteriorSelecionadoRef = useRef(null);

  useEffect(() => {
    if (selected) {
      anteriorSelecionadoRef.current = selected;
      detalhesTituloRef.current?.focus();
      return;
    }
    if (!anteriorSelecionadoRef.current) return;

    anteriorSelecionadoRef.current = null;
    if (itemSelecionadoRef.current?.isConnected) {
      itemSelecionadoRef.current.focus();
      itemSelecionadoRef.current = null;
    } else {
      listaTituloRef.current?.focus();
    }
  }, [selected]);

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
      categoria: o.categoria?.nome,
      endereco:  o.endereco,
      bairro:    o.bairro?.nome,
      descricao: o.descricao,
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
            focusMarkerId={focusMarkerId}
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
                <img src={selected.imagens[0].url} alt={`Ocorrência ${selected.titulo}${selected.categoria?.nome ? `, categoria ${selected.categoria.nome}` : ''}${selected.bairro?.nome ? `, bairro ${selected.bairro.nome}` : ''}${selected.endereco ? `, endereço ${selected.endereco}` : ''}`}
                  className="w-full h-40 object-cover rounded-xl mb-3" />
              )}
              <p className="mb-1"><StatusBadge nome={selected.status?.nome} /></p>
              <h2 ref={detalhesTituloRef} tabIndex="-1" className="font-bold text-slate-900 dark:text-white mt-2 mb-1 text-sm">{selected.titulo}</h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Categoria: {selected.categoria?.nome || 'Não informada'}
                {selected.bairro && <> · Bairro: {selected.bairro.nome}</>}
              </p>
              {selected.descricao && (
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">{selected.descricao}</p>
              )}
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-2">
                Localização: {selected.endereco || selected.bairro?.nome || (
                  selected.latitude && selected.longitude
                    ? `latitude ${Number(selected.latitude).toFixed(5)}, longitude ${Number(selected.longitude).toFixed(5)}`
                    : 'Não informada'
                )}
              </p>
              <Link to={`/ocorrencia/${selected.id}`}
                className="btn-outline text-sm w-full block text-center mt-4">
                Ver detalhes completos
              </Link>
            </div>
          ) : (
            /* Lista */
            <div className="flex flex-col h-full">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 font-medium">
                <p ref={listaTituloRef} tabIndex="-1" role="status" aria-live="polite">{loading ? 'Carregando ocorrências…' : `${ocorrencias.length} ocorrências encontradas.`}</p>
                <p className="mt-1">Selecione uma ocorrência na lista ou um marcador no mapa.</p>
                <button type="button" className="link-brand mt-2 underline" onClick={() => setListaExpandida(value => !value)}>
                  {listaExpandida ? 'Mostrar mapa' : 'Exibir somente a lista'}
                </button>
              </div>
              <div className="overflow-y-auto flex-1">
                {ocorrencias.map(o => (
                  <article key={o.id} className="px-4 py-3 border-b border-slate-100 dark:border-slate-700">
                    <button type="button" onClick={event => { itemSelecionadoRef.current = event.currentTarget; setSelected(o); setFocusMarkerId(o.id); }} aria-label={`Centralizar no mapa e ver detalhes rápidos de ${o.titulo}`}
                      className="w-full text-left rounded cursor-pointer focus-visible:outline">
                      <span className="block text-sm font-semibold text-slate-900 dark:text-white">{o.titulo}</span>
                    </button>
                    <p className="mt-1 text-xs text-slate-700 dark:text-slate-200">
                      Tipo: {o.categoria?.nome || 'Não informado'}
                    </p>
                    <p className="mt-1"><StatusBadge nome={o.status?.nome} /></p>
                    {o.descricao && <p className="mt-1 text-sm text-slate-700 dark:text-slate-200">{o.descricao}</p>}
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      Localização: {o.endereco || o.bairro?.nome || (
                        o.latitude && o.longitude
                          ? `latitude ${Number(o.latitude).toFixed(5)}, longitude ${Number(o.longitude).toFixed(5)}`
                          : 'Não informada'
                      )}
                    </p>
                    <Link to={`/ocorrencia/${o.id}`} className="link-brand mt-2 inline-block text-sm underline underline-offset-2">
                      Abrir ocorrência
                    </Link>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
