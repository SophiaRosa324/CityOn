import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import StatusBadge from '../components/StatusBadge';
import MapaLocalizacao from '../components/MapaLocalizacao';
import AccessibleDialog from '../components/AccessibleDialog';
import { SOROCABA_BOUNDS } from '../config/geografia';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

export default function OcorrenciaDetalhe() {
  const { id }              = useParams();
  const nav                 = useNavigate();
  const { isLogged, user, isSuperAdmin } = useAuth();
  const mapRef              = useRef(null);
  const mapInstance         = useRef(null);
  const fotoTriggerRef      = useRef(null);
  const fecharFotoRef       = useRef(null);

  const [o,          setO]          = useState(null);
  const [votos,      setVotos]      = useState(0);
  const [jaVotou,    setJaVotou]    = useState(false);
  const [votando,    setVotando]    = useState(false);
  const [favoritado, setFavoritado] = useState(false);
  const [erro,       setErro]       = useState('');
  const [editando,   setEditando]   = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [saving,     setSaving]     = useState(false);
  const [fotoIdx,    setFotoIdx]    = useState(null); // lightbox

  const [form, setForm] = useState({
    titulo: '', descricao: '', endereco: '', categoria_id: '', bairro_id: '', latitude: '', longitude: '',
  });
  const [categorias, setCategorias] = useState([]);
  const [bairros,    setBairros]    = useState([]);
  const [bairroIdentificado, setBairroIdentificado] = useState('');

  const ehDono = user && o && user.id === o.usuario_id;
  const podeEditar = ehDono || isSuperAdmin;

  useEffect(() => {
    api.get(`/ocorrencias/${id}`).then(r => {
      setO(r.data);
      setVotos(r.data.votos ?? 0);
      setForm({
        titulo:       r.data.titulo || '',
        descricao:    r.data.descricao || '',
        endereco:     r.data.endereco || '',
        categoria_id: String(r.data.categoria_id || ''),
        bairro_id:    String(r.data.bairro_id || ''),
        latitude:      r.data.latitude || '',
        longitude:     r.data.longitude || '',
      });
    }).catch(() => nav('/404'));
  }, [id]);

  useEffect(() => {
    if (fotoIdx === null) {
      fotoTriggerRef.current?.focus();
      return undefined;
    }

    fecharFotoRef.current?.focus();
    const navegarGaleria = (event) => {
      if (event.key === 'Escape') setFotoIdx(null);
      if (event.key === 'ArrowLeft' && o?.imagens?.length > 1) {
        setFotoIdx(index => (index - 1 + o.imagens.length) % o.imagens.length);
      }
      if (event.key === 'ArrowRight' && o?.imagens?.length > 1) {
        setFotoIdx(index => (index + 1) % o.imagens.length);
      }
    };
    document.addEventListener('keydown', navegarGaleria);
    return () => document.removeEventListener('keydown', navegarGaleria);
  }, [fotoIdx, o?.imagens?.length]);

  // Verifica se já votou e se favoritou
  useEffect(() => {
    if (!isLogged) {
      setJaVotou(false);
      setFavoritado(false);
      return;
    }

    Promise.all([
      api.get(`/ocorrencias/${id}/voto-status`).then(r => setJaVotou(r.data.ja_votou)).catch(() => setJaVotou(false)),
      api.get(`/ocorrencias/${id}/favorito-status`).then(r => setFavoritado(Boolean(r.data.favoritado))).catch(() => setFavoritado(false)),
    ]);
  }, [id, isLogged]);

  // Mapa
  useEffect(() => {
    if (!o?.latitude || !mapRef.current || mapInstance.current) return;
    const map = L.map(mapRef.current, {
      maxBounds: SOROCABA_BOUNDS,
      maxBoundsViscosity: 1,
      minZoom: 12,
    }).setView([o.latitude, o.longitude], 16);
    mapInstance.current = map;
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
    }).addTo(map);
    L.marker([o.latitude, o.longitude]).addTo(map).bindPopup(o.titulo).openPopup();
    return () => { map.remove(); mapInstance.current = null; };
  }, [o]);

  // Carrega listas de categorias/bairros quando abre edição
  useEffect(() => {
    if (!editando || categorias.length) return;
    api.get('/admin/categorias').then(r => setCategorias(r.data));
    api.get('/admin/bairros').then(r => setBairros(r.data));
  }, [editando]);

  const atualizarLocalizacao = useCallback((latitude, longitude) => {
    setForm(atual => ({ ...atual, latitude: String(latitude || ''), longitude: String(longitude || '') }));
  }, []);

  const preencherEnderecoDoMapa = useCallback(({ endereco, bairro }) => {
    setBairroIdentificado(bairro || '');
    setForm(atual => {
      const bairroEncontrado = bairros.find(item =>
        item.nome.localeCompare(bairro || '', 'pt-BR', { sensitivity: 'base' }) === 0
      );
      return {
        ...atual,
        endereco: endereco || atual.endereco,
        bairro_id: bairroEncontrado ? String(bairroEncontrado.id) : atual.bairro_id,
      };
    });
  }, [bairros]);

  const votar = async () => {
    if (!isLogged) { setErro('Faça login para apoiar esta ocorrência.'); return; }
    if (jaVotou)   { setErro('Você já apoiou esta ocorrência.'); return; }
    setVotando(true);
    try {
      const { data } = await api.post(`/ocorrencias/${id}/votar`);
      setVotos(Number(data.votos ?? votos + 1));
      setJaVotou(true);
      setErro('');
    } catch (e) {
      if (e.response?.status === 409) {
        setJaVotou(true);
      }
      setErro(e.response?.data?.erro || 'Erro ao registrar apoio.');
    } finally { setVotando(false); }
  };

  const toggleFavorito = async () => {
    if (!isLogged) { setErro('Faça login para favoritar.'); return; }
    try {
      const { data } = await api.post(`/ocorrencias/${id}/favoritar`);
      setFavoritado(Boolean(data.favoritado));
      setErro('');
    } catch (e) {
      setErro(e.response?.data?.erro || 'Erro ao atualizar favorito.');
    }
  };

  const salvarEdicao = async () => {
    setSaving(true);
    try {
      const { data } = await api.patch(`/ocorrencias/${id}`, form);
      setO(data);
      setEditando(false);
      setErro('');
    } catch (e) {
      setErro(e.response?.data?.erro || 'Erro ao salvar.');
    } finally { setSaving(false); }
  };

  const deletar = async () => {
    try {
      await api.delete(`/ocorrencias/${id}`);
      nav('/perfil');
    } catch (e) {
      setErro(e.response?.data?.erro || 'Erro ao excluir.');
      setConfirmDel(false);
    }
  };

  if (!o) return (
    <div role="status" aria-live="polite" className="flex items-center justify-center gap-3 h-64">
      <div aria-hidden="true" className="animate-spin w-8 h-8 border-4 border-brand border-t-transparent rounded-full" />
      Carregando ocorrência…
    </div>
  );

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <div className="flex items-center justify-between mb-4">
        <Link to="/mapa" className="text-sm text-brand hover:underline">← Voltar ao mapa</Link>
        {podeEditar && (
          <div className="flex gap-2">
            <button onClick={() => setEditando(!editando)}
              className={`text-sm px-3 py-1.5 rounded-lg border font-medium transition-colors ${
                editando ? 'bg-slate-100 border-slate-300 text-slate-700' : 'border-brand text-brand hover:bg-blue-50'
              }`}>
              {editando ? 'Cancelar' : <><i className="fa-solid fa-pen mr-1.5" />Editar</>}
            </button>
            <button onClick={() => setConfirmDel(true)}
              className="text-sm px-3 py-1.5 rounded-lg border border-red-300 text-red-600 hover:bg-red-50 font-medium">
              <><i className="fa-solid fa-trash-can mr-1.5" />Excluir</>
            </button>
          </div>
        )}
      </div>

      {/* Galeria com Lightbox */}
      {o.imagens?.length > 0 && (
        <div className="flex gap-2 mb-6 overflow-x-auto pb-1">
          {o.imagens.map((img, idx) => (
            <button key={img.id} type="button" onClick={event => { fotoTriggerRef.current = event.currentTarget; setFotoIdx(idx); }} aria-label={`Ampliar imagem ${idx + 1} da ocorrência: ${o.titulo}`}>
              <img src={img.url} alt={`Imagem ${idx + 1} da ocorrência ${o.titulo}${o.categoria?.nome ? `, categoria ${o.categoria.nome}` : ''}${o.endereco ? `, endereço ${o.endereco}` : ''}`}
                className="h-56 w-auto object-cover rounded-xl flex-shrink-0 border border-slate-200 hover:opacity-90 transition-opacity" />
            </button>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {fotoIdx !== null && (
        <AccessibleDialog className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4" labelledBy="lightbox-title" onDismiss={() => setFotoIdx(null)} closeOnBackdrop>
          <h2 id="lightbox-title" className="sr-only">{`Imagem ${fotoIdx + 1} de ${o.imagens.length}: ${o.titulo}`}</h2>
          <img src={o.imagens[fotoIdx].url} alt={`Imagem ${fotoIdx + 1} da ocorrência ${o.titulo}${o.categoria?.nome ? `, categoria ${o.categoria.nome}` : ''}${o.endereco ? `, endereço ${o.endereco}` : ''}`}
            className="max-h-full max-w-full rounded-xl object-contain"
            onClick={e => e.stopPropagation()} />
          <button ref={fecharFotoRef} type="button" onClick={() => setFotoIdx(null)} aria-label="Fechar imagem ampliada"
            className="absolute top-4 right-4 text-white text-2xl hover:text-slate-300"><i aria-hidden="true" className="fa-solid fa-xmark" /></button>
          {o.imagens.length > 1 && (
            <>
              <button type="button" onClick={e => { e.stopPropagation(); setFotoIdx((fotoIdx - 1 + o.imagens.length) % o.imagens.length); }} aria-label="Imagem anterior"
                className="absolute left-4 text-white text-3xl hover:text-slate-300"><i aria-hidden="true" className="fa-solid fa-chevron-left" /></button>
              <button type="button" onClick={e => { e.stopPropagation(); setFotoIdx((fotoIdx + 1) % o.imagens.length); }} aria-label="Próxima imagem"
                className="absolute right-4 text-white text-3xl hover:text-slate-300"><i aria-hidden="true" className="fa-solid fa-chevron-right" /></button>
            </>
          )}
        </AccessibleDialog>
      )}

      {/* Card principal */}
      <div className="card mb-5">
        {/* Formulário de edição */}
        {editando ? (
          <div className="space-y-4">
            <h2 className="font-bold text-slate-900 mb-2">Editar ocorrência</h2>
            <div>
              <label className="label" htmlFor="edit-occurrence-title">Título</label>
              <input id="edit-occurrence-title" className="input" value={form.titulo}
                onChange={e => setForm(p => ({ ...p, titulo: e.target.value }))} />
            </div>
            <div>
              <label className="label" htmlFor="edit-occurrence-category">Categoria</label>
              <select id="edit-occurrence-category" className="input" value={form.categoria_id}
                onChange={e => setForm(p => ({ ...p, categoria_id: e.target.value }))}>
                {categorias.map(c => <option key={c.id} value={c.id}>{c.icone} {c.nome}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="edit-occurrence-address">Endereço</label>
              <input id="edit-occurrence-address" className="input" value={form.endereco}
                onChange={e => setForm(p => ({ ...p, endereco: e.target.value }))} />
            </div>
            <div>
              <label className="label" htmlFor="edit-occurrence-neighborhood">Bairro identificado</label>
              <input id="edit-occurrence-neighborhood" className="input bg-slate-50" readOnly value={
                bairros.find(b => String(b.id) === form.bairro_id)?.nome || bairroIdentificado || 'Marque o ponto no mapa'
              } />
            </div>
            <div>
              <h3 className="label">Localização</h3>
              <MapaLocalizacao
                onChange={atualizarLocalizacao}
                onEnderecoEncontrado={preencherEnderecoDoMapa}
                latitudeInicial={form.latitude || undefined}
                longitudeInicial={form.longitude || undefined}
                altura="300px"
              />
            </div>
            <div>
              <label className="label" htmlFor="edit-occurrence-description">Descrição</label>
              <textarea id="edit-occurrence-description" className="input resize-none" rows={3} value={form.descricao}
                onChange={e => setForm(p => ({ ...p, descricao: e.target.value }))} />
            </div>
            <button onClick={salvarEdicao} disabled={saving} className="btn-primary w-full">
              {saving ? 'Salvando…' : 'Salvar alterações'}
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-3 flex-wrap mb-3">
              <StatusBadge nome={o.status?.nome} />
              <div className="flex items-center gap-2">
                {/* Botão favoritar */}
                <button onClick={toggleFavorito}
                  className={`text-sm px-3 py-1.5 rounded-lg transition-colors ${
                    favoritado
                      ? 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200'
                      : 'bg-slate-100 text-slate-600 hover:bg-amber-50 hover:text-amber-600'
                  }`}
                  title={favoritado ? 'Remover dos favoritos' : 'Favoritar'}>
                  {favoritado ? <><i className="fa-solid fa-star mr-1.5" />Favoritado</> : <><i className="fa-regular fa-star mr-1.5" />Favoritar</>}
                </button>

                {/* Botão votar */}
                <button onClick={votar} disabled={votando || jaVotou}
                  className={`flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg transition-colors ${
                    jaVotou
                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200 cursor-not-allowed'
                      : 'bg-slate-100 text-slate-600 hover:bg-brand hover:text-white'
                  } disabled:opacity-60`}>
                  <i className="fa-solid fa-thumbs-up" /> {jaVotou ? 'Apoiado' : 'Apoiar'} · <span className="font-bold">{votos}</span>
                </button>
              </div>
            </div>

            <h1 className="text-2xl font-bold text-slate-900 mb-3">{o.titulo}</h1>

            <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-600">
              <span>{o.categoria?.icone} {o.categoria?.nome}</span>
              {o.bairro   && <span className="flex items-center gap-1"><i className="fa-solid fa-map" /> {o.bairro.nome}</span>}
              <span className="flex items-center gap-1"><i className="fa-solid fa-user" /> {o.usuario?.nome}</span>
              <span className="flex items-center gap-1">
                <i className="fa-solid fa-calendar" />
                Ocorrido em {new Date(o.data_ocorrencia || o.criado_em).toLocaleDateString('pt-BR')}
              </span>
            </div>

            {o.endereco  && <p className="text-sm text-slate-500 mt-3 flex items-center gap-1.5"><i className="fa-solid fa-location-dot" /> {o.endereco}</p>}
            {o.descricao && <p className="text-slate-700 mt-4 leading-relaxed">{o.descricao}</p>}
          </>
        )}

        {erro && <p role="alert" aria-live="assertive" className="mt-3 text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{erro}</p>}
      </div>

      {/* Modal de confirmação de exclusão */}
      {confirmDel && (
        <AccessibleDialog className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" labelledBy="delete-confirmation-title" onDismiss={() => setConfirmDel(false)}>
          <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full">
            <h3 id="delete-confirmation-title" className="font-bold text-slate-900 mb-2">Confirmar exclusão</h3>
            <p className="text-sm text-slate-600 mb-5">
              A ocorrência será removida. Esta ação pode ser revertida por um administrador.
            </p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setConfirmDel(false)} className="btn-outline flex-1">Cancelar</button>
              <button type="button" onClick={deletar} className="flex-1 bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 font-medium">
                Excluir
              </button>
            </div>
          </div>
        </AccessibleDialog>
      )}

      {/* Mapa */}
      {o.latitude && (
        <div className="relative isolate z-0 rounded-2xl overflow-hidden border border-slate-200 mb-5" style={{ height: 280 }}>
          <div ref={mapRef} className="relative z-0 w-full h-full" />
        </div>
      )}

      {/* Histórico */}
      {o.historico?.length > 0 && (
        <div className="card">
          <h2 className="font-semibold text-slate-900 mb-4 flex items-center gap-2"><i className="fa-solid fa-clock-rotate-left" /> Histórico</h2>
          <div className="relative pl-5 space-y-5">
            <div className="absolute left-1.5 top-1 bottom-1 w-px bg-slate-200" />
            {o.historico.map((h) => (
              <div key={h.id} className="relative">
                <div className="absolute -left-5 top-1 w-3 h-3 rounded-full bg-brand border-2 border-white" />
                <div className="flex items-center gap-2 flex-wrap">
                  <StatusBadge nome={h.status?.nome} />
                  <span className="text-xs text-slate-400">
                    {new Date(h.criado_em).toLocaleString('pt-BR')}
                  </span>
                  {h.usuario && <span className="text-xs text-slate-400">por {h.usuario.nome}</span>}
                </div>
                {h.observacao && <p className="text-sm text-slate-600 mt-1">{h.observacao}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}