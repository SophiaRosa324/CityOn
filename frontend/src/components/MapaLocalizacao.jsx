/**
 * MapaLocalizacao.jsx — Seleção de localização para nova ocorrência
 * Reescrito de Mapbox GL JS para Leaflet + OpenStreetMap.
 *
 * Funcionalidades preservadas:
 *   - Geolocalização automática ao abrir
 *   - Busca de endereço via Nominatim (OpenStreetMap, gratuito, sem chave)
 *   - Clique no mapa para marcar ponto
 *   - Coordenadas manuais
 *   - Pin arrastável
 *   - Botões Centralizar e Limpar
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { SOROCABA_BOUNDS, ficaEmSorocaba } from '../config/geografia';

// Cidade padrão quando geolocalização é negada
const CIDADE_PADRAO = {
  nome:      'Sorocaba, SP',
  latitude:  -23.5015,
  longitude: -47.4526,
  zoom:      13,
};

const ZOOM_USUARIO  = 15;
const ZOOM_ENDERECO = 16;
const ZOOM_MANUAL   = 15;

// ── Ícones ────────────────────────────────────────────────────────────────────

function criarIconePin() {
  return L.divIcon({
    className: '',
    html: `<svg width="28" height="36" viewBox="0 0 28 36" fill="none">
      <path d="M14 0C6.268 0 0 6.268 0 14C0 24.5 14 36 14 36C14 36 28 24.5 28 14C28 6.268 21.732 0 14 0Z" fill="#DC2626"/>
      <circle cx="14" cy="14" r="6" fill="white"/>
    </svg>`,
    iconSize:   [28, 36],
    iconAnchor: [14, 36],
  });
}

function criarIconeUsuario() {
  return L.divIcon({
    className: '',
    html: `
      <div style="position:relative;width:20px;height:20px;">
        <div style="position:absolute;inset:0;background:#2563EB;border-radius:50%;border:3px solid white;box-shadow:0 2px 8px rgba(37,99,235,.6);"></div>
        <div style="position:absolute;inset:-8px;background:rgba(37,99,235,.2);border-radius:50%;"></div>
      </div>
      `,
    iconSize:   [20, 20],
    iconAnchor: [10, 10],
  });
}

// ── Hook de geolocalização ────────────────────────────────────────────────────
function useGeolocalizacao() {
  const [estado, setEstado] = useState('idle');

  const obter = useCallback(() => new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      setEstado('negado');
      return reject(new Error('Geolocalização não suportada.'));
    }
    setEstado('buscando');
    navigator.geolocation.getCurrentPosition(
      (pos) => { setEstado('ok'); resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }); },
      (err) => { setEstado(err.code === 1 ? 'negado' : 'erro'); reject(err); },
      { timeout: 10000, maximumAge: 30000 }
    );
  }), []);

  return { estado, obter };
}

// ── Hook de busca de endereço via Nominatim (sem chave de API) ────────────────
function useBuscaEndereco() {
  const [buscando, setBuscando] = useState(false);
  const [erro,     setErro]     = useState('');

  const buscar = useCallback(async (texto) => {
    if (!texto.trim()) return null;
    setBuscando(true);
    setErro('');
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&bounded=1&viewbox=-47.6000,-23.3500,-47.2833,-23.5834&q=${encodeURIComponent(texto)}`;
      const res  = await fetch(url, { headers: { 'Accept-Language': 'pt-BR' } });
      const data = await res.json();
      if (!data.length) {
        setErro('Endereço não encontrado.');
        return null;
      }
      const encontrado = {
        lat:   parseFloat(data[0].lat),
        lng:   parseFloat(data[0].lon),
        label: data[0].display_name,
      };
      if (!ficaEmSorocaba(encontrado.lat, encontrado.lng)) {
        setErro('Escolha um endereço dentro de Sorocaba.');
        return null;
      }
      return encontrado;
    } catch {
      setErro('Erro ao buscar endereço. Verifique sua conexão.');
      return null;
    } finally {
      setBuscando(false);
    }
  }, []);

  return { buscar, buscando, erro, setErro };
}

// ── Componente principal ──────────────────────────────────────────────────────
export default function MapaLocalizacao({
  onChange,
  onEnderecoEncontrado,
  latitudeInicial,
  longitudeInicial,
  altura = '380px',
}) {
  const containerRef   = useRef(null);
  const mapRef         = useRef(null);
  const pinRef         = useRef(null);   // marcador arrastável da ocorrência
  const marcadorGeoRef = useRef(null);   // marcador "sua localização"
  const onEnderecoRef  = useRef(onEnderecoEncontrado);

  const [coordenadas,        setCoordenadas]        = useState(null);
  const [abaAtiva,           setAbaAtiva]           = useState('geo');
  const [msgStatus,          setMsgStatus]          = useState('');
  const [tipoStatus,         setTipoStatus]         = useState('info');
  const [buscaTexto,         setBuscaTexto]         = useState('');
  const [painelManualAberto, setPainelManualAberto] = useState(false);
  const [coordManualLat,     setCoordManualLat]     = useState('');
  const [coordManualLng,     setCoordManualLng]     = useState('');

  const geo   = useGeolocalizacao();
  const nomim = useBuscaEndereco();

  useEffect(() => {
    onEnderecoRef.current = onEnderecoEncontrado;
  }, [onEnderecoEncontrado]);

  const mostrarStatus = (msg, tipo = 'info') => { setMsgStatus(msg); setTipoStatus(tipo); };

  // ── Inicializa o mapa ──────────────────────────────────────────────────────
  useEffect(() => {
    if (mapRef.current) return;

    const map = L.map(containerRef.current, {
      zoomControl: false,
      maxBounds: SOROCABA_BOUNDS,
      maxBoundsViscosity: 1,
      minZoom: 12,
    })
      .setView([CIDADE_PADRAO.latitude, CIDADE_PADRAO.longitude], CIDADE_PADRAO.zoom);

    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://openstreetmap.org">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    // Cursor crosshair indica modo de seleção
    map.getContainer().style.cursor = 'crosshair';

    // Clique no mapa → posiciona pin
    map.on('click', (e) => {
      colocarPin(e.latlng.lat, e.latlng.lng, map);
    });

    // Ao editar, preserva a posição já registrada; em um novo relato, usa a geolocalização.
    if (latitudeInicial != null && longitudeInicial != null) {
      colocarPin(Number(latitudeInicial), Number(longitudeInicial), map);
      voarPara(Number(latitudeInicial), Number(longitudeInicial), ZOOM_ENDERECO, map);
    } else {
      obterGeolocalizacao(map, true);
    }

    return () => { map.remove(); mapRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Helpers ───────────────────────────────────────────────────────────────
  const voarPara = useCallback((lat, lng, zoom, mapa) => {
    const m = mapa ?? mapRef.current;
    m?.flyTo([lat, lng], zoom, { animate: true, duration: 0.7 });
  }, []);

  const colocarPin = useCallback((lat, lng, mapa) => {
    const m = mapa ?? mapRef.current;
    if (!m) return;
    if (!ficaEmSorocaba(lat, lng)) {
      mostrarStatus('Escolha um ponto dentro de Sorocaba.', 'erro');
      return;
    }

    if (pinRef.current) m.removeLayer(pinRef.current);

    const pin = L.marker([lat, lng], { icon: criarIconePin(), draggable: true, title: 'Pino da ocorrência. Arraste para ajustar a localização.', alt: 'Local da ocorrência selecionado' }).addTo(m);

    pin.on('dragend', () => {
      const pos = pin.getLatLng();
      atualizarCoordenadas(pos.lat, pos.lng);
    });

    pinRef.current = pin;
    atualizarCoordenadas(lat, lng);
  }, []); // eslint-disable-line

  const atualizarCoordenadas = useCallback((lat, lng) => {
    const c = { lat: parseFloat(lat.toFixed(6)), lng: parseFloat(lng.toFixed(6)) };
    setCoordenadas(c);
    onChange?.(c.lat, c.lng);
  }, [onChange]);

  // Identifica rua e bairro a partir do ponto marcado, sem exigir uma lista fixa de bairros.
  useEffect(() => {
    if (!coordenadas || !onEnderecoRef.current) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coordenadas.lat}&lon=${coordenadas.lng}`;
        const res = await fetch(url, {
          signal: controller.signal,
          headers: { 'Accept-Language': 'pt-BR' },
        });
        if (!res.ok) return;
        const resultado = await res.json();
        const endereco = resultado.address ?? {};
        const rua = [endereco.road, endereco.house_number].filter(Boolean).join(', ');
        const bairro = endereco.suburb || endereco.neighbourhood || endereco.city_district || endereco.quarter || '';
        onEnderecoRef.current?.({ endereco: rua || resultado.display_name || '', bairro });
      } catch (erro) {
        if (erro.name !== 'AbortError') console.warn('Não foi possível identificar o endereço do marcador.');
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [coordenadas]);

  // ── Geolocalização ────────────────────────────────────────────────────────
  const obterGeolocalizacao = useCallback(async (mapa, silencioso = false) => {
    setMsgStatus('');
    try {
      const { lat, lng } = await geo.obter();
      const m = mapa ?? mapRef.current;

      if (marcadorGeoRef.current) m.removeLayer(marcadorGeoRef.current);
      marcadorGeoRef.current = L.marker([lat, lng], { icon: criarIconeUsuario(), title: 'Sua localização', alt: 'Sua localização atual' })
        .bindPopup('Sua localização')
        .addTo(m);

      colocarPin(lat, lng, m);
      voarPara(lat, lng, ZOOM_USUARIO, m);
      mostrarStatus('Localização atual aplicada!', 'ok');
    } catch (err) {
      if (silencioso) {
        mostrarStatus(`Mapa iniciado em ${CIDADE_PADRAO.nome}. Clique no mapa para marcar o local.`, 'info');
      } else {
        mostrarStatus(
          err.code === 1
            ? 'Permissão negada. Clique no mapa ou busque um endereço.'
            : 'Não foi possível obter sua localização.',
          'erro'
        );
      }
    }
  }, [geo, colocarPin, voarPara]);

  // ── Busca de endereço ─────────────────────────────────────────────────────
  const buscarEndereco = useCallback(async (e) => {
    e?.preventDefault();
    const resultado = await nomim.buscar(buscaTexto);
    if (!resultado) return;
    colocarPin(resultado.lat, resultado.lng);
    voarPara(resultado.lat, resultado.lng, ZOOM_ENDERECO);
    mostrarStatus(`Encontrado: ${resultado.label.split(',').slice(0, 2).join(',')}`, 'ok');
  }, [nomim, buscaTexto, colocarPin, voarPara]);

  // ── Coordenadas manuais ───────────────────────────────────────────────────
  const aplicarManual = useCallback(() => {
    const lat = parseFloat(coordManualLat);
    const lng = parseFloat(coordManualLng);
    if (isNaN(lat) || isNaN(lng)) return mostrarStatus('Insira coordenadas numéricas válidas.', 'erro');
    if (lat < -90  || lat > 90)  return mostrarStatus('Latitude deve estar entre -90 e 90.', 'erro');
    if (lng < -180 || lng > 180) return mostrarStatus('Longitude deve estar entre -180 e 180.', 'erro');
    if (!ficaEmSorocaba(lat, lng)) return mostrarStatus('Insira coordenadas dentro de Sorocaba.', 'erro');
    colocarPin(lat, lng);
    voarPara(lat, lng, ZOOM_MANUAL);
    mostrarStatus('Localização manual aplicada!', 'ok');
  }, [coordManualLat, coordManualLng, colocarPin, voarPara]);

  // ── Limpar marcador ───────────────────────────────────────────────────────
  const limpar = useCallback(() => {
    if (pinRef.current && mapRef.current) {
      mapRef.current.removeLayer(pinRef.current);
      pinRef.current = null;
    }
    setCoordenadas(null);
    onChange?.(null, null);
    mostrarStatus('Marcador removido.', 'info');
  }, [onChange]);

  // ── Centralizar no ponto marcado ──────────────────────────────────────────
  const centralizar = useCallback(() => {
    if (!coordenadas || !mapRef.current) return;
    mapRef.current.flyTo([coordenadas.lat, coordenadas.lng], mapRef.current.getZoom(), { animate: true, duration: 0.5 });
  }, [coordenadas]);

  const estiloStatus = {
    ok:   'bg-emerald-50 text-emerald-700 border-emerald-200',
    erro: 'bg-red-50 text-red-700 border-red-200',
    info: 'bg-blue-50 text-blue-700 border-blue-200',
  };

  const Spinner = () => (
    <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
    </svg>
  );

  return (
    <div className="flex flex-col gap-3">

      {/* Barra de ferramentas */}
      <div className="flex flex-wrap gap-2">
        <button type="button"
          onClick={() => { setAbaAtiva('geo'); obterGeolocalizacao(); }}
          aria-pressed={abaAtiva === 'geo'}
          disabled={geo.estado === 'buscando'}
          className={`flex items-center gap-1.5 text-sm font-medium px-3 py-2 rounded-lg border transition-colors ${
            abaAtiva === 'geo'
              ? 'bg-brand text-white border-brand'
              : 'bg-white text-slate-700 border-slate-300 hover:border-brand hover:text-brand'
          } disabled:opacity-50`}>
          {geo.estado === 'buscando' ? <Spinner /> : <i aria-hidden="true" className="fa-solid fa-location-crosshairs" />} Minha localização
        </button>

        <button type="button"
          onClick={() => setAbaAtiva(abaAtiva === 'busca' ? 'geo' : 'busca')}
          aria-pressed={abaAtiva === 'busca'}
          className={`flex items-center gap-1.5 text-sm font-medium px-3 py-2 rounded-lg border transition-colors ${
            abaAtiva === 'busca'
              ? 'bg-brand text-white border-brand'
              : 'bg-white text-slate-700 border-slate-300 hover:border-brand hover:text-brand'
          }`}>
          <i aria-hidden="true" className="fa-solid fa-magnifying-glass" /> Buscar endereço
        </button>

        <button type="button"
          onClick={() => { setAbaAtiva('manual'); setPainelManualAberto(p => !p); }}
          aria-expanded={painelManualAberto && abaAtiva === 'manual'}
          className={`flex items-center gap-1.5 text-sm font-medium px-3 py-2 rounded-lg border transition-colors ${
            abaAtiva === 'manual'
              ? 'bg-brand text-white border-brand'
              : 'bg-white text-slate-700 border-slate-300 hover:border-brand hover:text-brand'
          }`}>
          <i aria-hidden="true" className={`fa-solid ${painelManualAberto && abaAtiva === 'manual' ? 'fa-chevron-up' : 'fa-chevron-down'}`} /> Coordenadas
        </button>

        <div className="flex-1" /> 

        {coordenadas && (
          <button type="button" onClick={centralizar}
            className="flex items-center gap-1.5 text-sm text-slate-600 border border-slate-300 px-3 py-2 rounded-lg hover:bg-slate-50 transition-colors">
            <i aria-hidden="true" className="fa-solid fa-crosshairs" /> Centralizar
          </button>
        )}
        {coordenadas && (
          <button type="button" onClick={limpar}
            className="flex items-center gap-1.5 text-sm text-red-600 border border-red-200 px-3 py-2 rounded-lg hover:bg-red-50 transition-colors">
            <i aria-hidden="true" className="fa-solid fa-xmark" /> Limpar
          </button>
        )}
      </div>

      {/* Busca de endereço */}
      {abaAtiva === 'busca' && (
        <div className="flex gap-2" role="search">
          <label className="sr-only" htmlFor="location-address-search">Buscar endereço no mapa</label>
          <input id="location-address-search" className="input flex-1"
            placeholder="Ex: Rua XV de Novembro, Sorocaba"
            aria-describedby={nomim.erro ? 'location-search-error' : undefined}
            aria-invalid={Boolean(nomim.erro)}
            value={buscaTexto}
            onChange={e => { setBuscaTexto(e.target.value); nomim.setErro(''); }}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                buscarEndereco();
              }
            }} />
          <button type="button" onClick={buscarEndereco} disabled={nomim.buscando || !buscaTexto.trim()}
            className="btn-primary px-4 flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50">
            {nomim.buscando ? <Spinner /> : <i className="fa-solid fa-magnifying-glass" />}
            {nomim.buscando ? 'Buscando...' : 'Buscar'}
          </button>
        </div>
      )}

      {nomim.erro && (
        <p id="location-search-error" role="alert" className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg border border-red-200">
          {nomim.erro}
        </p>
      )}

      {/* Coordenadas manuais */}
      {abaAtiva === 'manual' && painelManualAberto && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
          <p className="text-xs text-slate-500 font-medium">Inserir coordenadas manualmente</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="manual-latitude">Latitude</label>
              <input className="input" type="number" step="any" min="-90" max="90"
                id="manual-latitude"
                placeholder="-23.501500" value={coordManualLat}
                onChange={e => setCoordManualLat(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="manual-longitude">Longitude</label>
              <input className="input" type="number" step="any" min="-180" max="180"
                id="manual-longitude"
                placeholder="-47.452600" value={coordManualLng}
                onChange={e => setCoordManualLng(e.target.value)} />
            </div>
          </div>
          <button type="button" onClick={aplicarManual}
            disabled={!coordManualLat || !coordManualLng}
            className="btn-primary w-full disabled:opacity-50">
            Ir para localização
          </button>
        </div>
      )}

      {/* Mensagem de status */}
      {msgStatus && (
        <p role={tipoStatus === 'erro' ? 'alert' : 'status'} aria-live={tipoStatus === 'erro' ? 'assertive' : 'polite'} className={`flex items-center gap-2 text-sm px-3 py-2 rounded-lg border ${estiloStatus[tipoStatus]}`}>
          {tipoStatus === 'ok'   && <i aria-hidden="true" className="fa-solid fa-circle-check" />}
          {tipoStatus === 'erro' && <i aria-hidden="true" className="fa-solid fa-triangle-exclamation" />}
          {tipoStatus === 'info' && <i aria-hidden="true" className="fa-solid fa-circle-info" />}
          {msgStatus}
        </p>
      )}

      {/* Mapa */}
      <div
        ref={containerRef}
        role="region"
        aria-label="Mapa para escolher o local da ocorrência. Use Tab para focar no mapa e as setas para navegar; também é possível pesquisar endereço ou inserir coordenadas manualmente."
        aria-describedby="location-map-help"
        style={{ height: altura, width: '100%', zIndex: 0 }}
        className="relative isolate z-0 rounded-xl overflow-hidden border border-slate-200"
      />

      {/* Coordenadas selecionadas */}
      {coordenadas ? (
        <p className="text-xs text-emerald-700 font-medium flex items-center gap-1.5">
          <i className="fa-solid fa-circle-check" />
          ✓ Ponto marcado: {coordenadas.lat}, {coordenadas.lng}
          <span className="text-slate-400 font-normal ml-1">· Arraste o pin para ajustar</span>
        </p>
      ) : (
        <p id="location-map-help" className="text-xs text-slate-600">
          Clique no mapa para marcar o local do problema.
        </p>
      )}
    </div>
  );
}
