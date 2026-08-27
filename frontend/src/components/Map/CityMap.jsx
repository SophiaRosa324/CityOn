/**
 * CityMap.jsx — Mapa de ocorrências com Leaflet + OpenStreetMap
 *
 * Reescrito de Mapbox GL JS para Leaflet.
 * Interface de props idêntica — nenhuma página pai precisa mudar.
 *
 * Props:
 *   ocorrencias   Array       — lista de ocorrências da API
 *   filtrosAtivos Set<number> — status_ids visíveis (ex: new Set([1,2,3,4]))
 *   selecionada   object|null — ocorrência selecionada pela sidebar
 *   onSelecionar  fn(o)       — callback ao clicar num marcador
 *   modoSelecao   boolean     — true: modo "escolher localização"
 *   onLocalizacao fn(lat,lng) — callback no modo seleção
 *   center        [lat,lng]
 *   zoom          number
 *   altura        string      — altura CSS
 */

import { useEffect, useRef, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Corrige ícones padrão do Leaflet com Vite (assets não são resolvidos automaticamente)
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// ── Cores por status_id (mesmas do restante do sistema) ─────────────────────
export const STATUS_COLORS = {
  1: '#F59E0B',  // Pendente
  2: '#EF4444',  // Urgente
  3: '#3B82F6',  // Em Analise
  4: '#10B981',  // Resolvido
};

export const STATUS_NOMES = {
  1: 'Pendente',
  2: 'Urgente',
  3: 'Em Analise',
  4: 'Resolvido',
};

// ── Ícone circular colorido por status ───────────────────────────────────────
function criarIconeStatus(cor) {
  return L.divIcon({
    className: '',
    html: `<div style="
      width:16px; height:16px;
      background:${cor};
      border-radius:50%;
      border:2.5px solid white;
      box-shadow:0 2px 8px rgba(0,0,0,.35);
      transition:transform .15s;
      cursor:pointer;
    "></div>`,
    iconSize:   [16, 16],
    iconAnchor: [8, 8],
  });
}

// Ícone de pin arrastável (modo seleção)
function criarIconePin(cor = '#1D4ED8') {
  return L.divIcon({
    className: '',
    html: `<svg width="28" height="36" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M14 0C6.268 0 0 6.268 0 14C0 24.5 14 36 14 36C14 36 28 24.5 28 14C28 6.268 21.732 0 14 0Z" fill="${cor}"/>
      <circle cx="14" cy="14" r="6" fill="white"/>
    </svg>`,
    iconSize:   [28, 36],
    iconAnchor: [14, 36],
  });
}

// Ícone pulsante de posição do usuário
function criarIconeUsuario() {
  return L.divIcon({
    className: '',
    html: `
      <div style="position:relative;width:20px;height:20px;">
        <div style="position:absolute;inset:0;background:#3B82F6;border-radius:50%;border:3px solid white;box-shadow:0 2px 8px rgba(59,130,246,.6);"></div>
        <div style="position:absolute;inset:-8px;background:rgba(59,130,246,.2);border-radius:50%;animation:pulsar-city 1.8s ease-out infinite;"></div>
      </div>
      <style>@keyframes pulsar-city{0%{transform:scale(.6);opacity:.9}100%{transform:scale(1.8);opacity:0}}</style>`,
    iconSize:   [20, 20],
    iconAnchor: [10, 10],
  });
}

// ── HTML do popup ─────────────────────────────────────────────────────────────
function htmlPopup(o) {
  const cor       = STATUS_COLORS[o.status_id] ?? '#6B7280';
  const statusNome = o.status?.nome ?? STATUS_NOMES[o.status_id] ?? 'Desconhecido';
  const categNome  = o.categoria?.nome ?? '';
  const bairroNome = o.bairro?.nome ?? '';
  const votos      = o.votos ?? 0;
  const foto       = o.imagens?.[0]?.url ?? null;

  return `
    <div style="min-width:200px;max-width:260px;font-family:Arial,sans-serif;">
      ${foto ? `<img src="${foto}" alt="" style="width:calc(100% + 30px);margin:-13px -13px 10px;height:120px;object-fit:cover;border-radius:6px 6px 0 0;">` : ''}
      <div style="display:flex;align-items:center;gap:5px;margin-bottom:7px;">
        <span style="
          display:inline-flex;align-items:center;gap:4px;
          background:${cor}20;color:${cor};
          font-size:11px;font-weight:600;
          padding:2px 7px;border-radius:99px;
          border:1px solid ${cor}40;
        ">
          <span style="width:6px;height:6px;border-radius:50%;background:${cor};display:inline-block;"></span>
          ${statusNome}
        </span>
      </div>
      <p style="margin:0 0 5px;font-weight:700;font-size:13px;color:#1E293B;line-height:1.3;">${o.titulo}</p>
      ${categNome  ? `<p style="margin:0 0 2px;font-size:12px;color:#64748B;">📁 ${categNome}</p>` : ''}
      ${bairroNome ? `<p style="margin:0 0 2px;font-size:12px;color:#64748B;">🗺️ ${bairroNome}</p>` : ''}
      ${o.endereco ? `<p style="margin:0 0 2px;font-size:12px;color:#64748B;">📍 ${o.endereco}</p>` : ''}
      <p style="margin:6px 0 8px;font-size:12px;color:#64748B;">👍 ${votos} apoio${votos !== 1 ? 's' : ''}</p>
      <a href="/ocorrencia/${o.id}"
         style="display:block;text-align:center;background:#1D4ED8;color:white;
                font-size:12px;font-weight:600;padding:7px;border-radius:7px;text-decoration:none;">
        Ver ocorrência →
      </a>
    </div>`;
}

// ── Componente ────────────────────────────────────────────────────────────────
export default function CityMap({
  ocorrencias    = [],
  filtrosAtivos  = new Set([1, 2, 3, 4]),
  selecionada    = null,
  onSelecionar,
  modoSelecao    = false,
  onLocalizacao,
  center         = [-23.5015, -47.4526],
  zoom           = 13,
  altura         = '100%',
}) {
  const containerRef  = useRef(null);
  const mapRef        = useRef(null);
  const marcadoresRef = useRef(new Map()); // id → marcador Leaflet
  const pinSelecaoRef = useRef(null);      // pin arrastável no modo seleção
  const marcadorGeoRef= useRef(null);      // marcador "sua localização"

  // ── Inicializa o mapa ──────────────────────────────────────────────────────
  useEffect(() => {
    if (mapRef.current) return;

    const map = L.map(containerRef.current, { zoomControl: false })
      .setView(center, zoom);

    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://openstreetmap.org">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Modo seleção de localização ───────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!modoSelecao) {
      map.getContainer().style.cursor = '';
      if (pinSelecaoRef.current) { map.removeLayer(pinSelecaoRef.current); pinSelecaoRef.current = null; }
      return;
    }

    map.getContainer().style.cursor = 'crosshair';

    const onClick = (e) => {
      const { lat, lng } = e.latlng;

      if (pinSelecaoRef.current) map.removeLayer(pinSelecaoRef.current);

      const pin = L.marker([lat, lng], {
        icon: criarIconePin(),
        draggable: true,
      }).addTo(map);

      pin.on('dragend', () => {
        const pos = pin.getLatLng();
        onLocalizacao?.(pos.lat, pos.lng);
      });

      pinSelecaoRef.current = pin;
      onLocalizacao?.(lat, lng);
    };

    map.on('click', onClick);
    return () => {
      map.off('click', onClick);
      map.getContainer().style.cursor = '';
    };
  }, [modoSelecao, onLocalizacao]);

  // ── Atualiza marcadores das ocorrências ───────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const idsNovos   = new Set(ocorrencias.map(o => o.id));
    const idsAntigos = new Set(marcadoresRef.current.keys());

    // Remove marcadores que saíram da lista
    for (const id of idsAntigos) {
      if (!idsNovos.has(id)) {
        map.removeLayer(marcadoresRef.current.get(id));
        marcadoresRef.current.delete(id);
      }
    }

    for (const o of ocorrencias) {
      if (!o.latitude || !o.longitude) continue;

      const lat = parseFloat(o.latitude);
      const lng = parseFloat(o.longitude);
      const cor  = STATUS_COLORS[o.status_id] ?? '#6B7280';
      const vis  = filtrosAtivos.has(o.status_id);

      if (marcadoresRef.current.has(o.id)) {
        // Já existe: só atualiza visibilidade
        const m = marcadoresRef.current.get(o.id);
        vis ? map.addLayer(m) : map.removeLayer(m);
      } else {
        // Cria novo marcador
        const marker = L.marker([lat, lng], { icon: criarIconeStatus(cor) });

        marker.bindPopup(htmlPopup(o), { maxWidth: 280 });

        marker.on('click', () => {
          onSelecionar?.(o);
          marker.openPopup();
        });

        if (vis) marker.addTo(map);
        marcadoresRef.current.set(o.id, marker);
      }
    }
  }, [ocorrencias, filtrosAtivos, onSelecionar]);

  // ── Centraliza no marcador selecionado pela sidebar ───────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selecionada?.latitude || !selecionada?.longitude) return;

    const lat = parseFloat(selecionada.latitude);
    const lng = parseFloat(selecionada.longitude);

    map.flyTo([lat, lng], 16, { animate: true, duration: 0.8 });

    const marker = marcadoresRef.current.get(selecionada.id);
    if (marker) marker.openPopup();
  }, [selecionada]);

  // ── API imperativa exposta no container (usada pelo MapaLocalizacao) ──────
  const centralizarNaGeolocalizacao = useCallback((lat, lng) => {
    const map = mapRef.current;
    if (!map) return;

    if (marcadorGeoRef.current) map.removeLayer(marcadorGeoRef.current);
    marcadorGeoRef.current = L.marker([lat, lng], { icon: criarIconeUsuario() })
      .bindPopup('Sua localização')
      .addTo(map);

    map.flyTo([lat, lng], 15, { animate: true, duration: 0.8 });

    if (modoSelecao) {
      if (pinSelecaoRef.current) map.removeLayer(pinSelecaoRef.current);
      const pin = L.marker([lat, lng], { icon: criarIconePin(), draggable: true }).addTo(map);
      pin.on('dragend', () => {
        const pos = pin.getLatLng();
        onLocalizacao?.(pos.lat, pos.lng);
      });
      pinSelecaoRef.current = pin;
      onLocalizacao?.(lat, lng);
    }
  }, [modoSelecao, onLocalizacao]);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.__centralizarGeo = centralizarNaGeolocalizacao;
      containerRef.current.__voarPara = (lat, lng, z = 15) =>
        mapRef.current?.flyTo([lat, lng], z, { animate: true, duration: 0.8 });
      containerRef.current.__limparPin = () => {
        if (pinSelecaoRef.current && mapRef.current) {
          mapRef.current.removeLayer(pinSelecaoRef.current);
          pinSelecaoRef.current = null;
        }
      };
    }
  }, [centralizarNaGeolocalizacao]);

  return (
    <div
      ref={containerRef}
      style={{ height: altura, width: '100%', zIndex: 0 }}
      className="rounded-xl overflow-hidden"
    />
  );
}
