import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { SOROCABA_BOUNDS } from '../config/geografia';

// Fix default icon paths (problema conhecido com Vite + Leaflet)
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const STATUS_COLORS = {
  1: '#D97706',  // Pendente
  2: '#DC2626',  // Urgente
  3: '#2563EB',  // Em Análise
  4: '#059669',  // Resolvido
};

const STATUS_ICONS = {
  1: 'fa-hourglass-half',
  2: 'fa-triangle-exclamation',
  3: 'fa-magnifying-glass',
  4: 'fa-circle-check',
};

/**
 * Componente de mapa reutilizável baseado em Leaflet.
 *
 * Props:
 *  center      [lat, lng]   – centro inicial
 *  zoom        number       – zoom inicial
 *  markers     Array        – [{ lat, lng, titulo, status_id, id }]
 *  onMapClick  fn(lat, lng) – callback ao clicar no mapa (modo seleção)
 *  height      string       – altura CSS (default '100%')
 */
export default function LeafletMap({
  center = [-23.4982, -47.458277],
  zoom   = 13,
  markers = [],
  onMapClick,
  onMarkerClick,
  focusMarkerId,
  height = '100%',
}) {  
  const containerRef = useRef(null);
  const mapRef       = useRef(null);
  const clickMarker  = useRef(null);
  const layerGroup   = useRef(null);
  const markersById  = useRef(new Map());

  // Inicializa mapa uma única vez
  useEffect(() => {
    if (mapRef.current) return;
    const map = L.map(containerRef.current, {
      maxBounds: SOROCABA_BOUNDS,
      maxBoundsViscosity: 1,
      minZoom: 12,
    }).setView(center, zoom);
    mapRef.current  = map;
    layerGroup.current = L.layerGroup().addTo(map);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://openstreetmap.org">OpenStreetMap</a>',
    }).addTo(map);

    if (onMapClick) {
      map.on('click', ({ latlng }) => {
        if (clickMarker.current) map.removeLayer(clickMarker.current);
        clickMarker.current = L.marker([latlng.lat, latlng.lng], {
          title: 'Localização selecionada. Marcador temporário.',
          alt: 'Localização selecionada',
        }).addTo(map);
        onMapClick(latlng.lat, latlng.lng);
      });
    }

    // Recalcula o tamanho do mapa sempre que o container mudar de tamanho
    // (rotação do celular, sidebar abrindo/fechando, layout responsivo, etc.)
    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Atualiza marcadores quando a prop muda
  useEffect(() => {
    if (!layerGroup.current) return;
    layerGroup.current.clearLayers();
    markersById.current.clear();

    markers.forEach((marker) => {
      const { lat, lng, titulo, status_id } = marker;
      if (!lat || !lng) return;
      const color = STATUS_COLORS[status_id] ?? '#64748B';
      const statusIcon = STATUS_ICONS[status_id];
      const icon  = L.divIcon({
        className: '',
        html: `<div style="
          background:${color};width:32px;height:32px;
          border-radius:50%;
          box-shadow:0 2px 6px rgba(0,0,0,.35);cursor:pointer;
          display:flex;align-items:center;justify-content:center;
          color:white;font-size:18px
        ">${statusIcon ? `<i class="fa-solid ${statusIcon}" aria-hidden="true"></i>` : ''}</div>`,
        iconSize:   [32, 32],
        iconAnchor: [16, 16],
      });

      const statusText = marker.status?.nome || 'Status não informado';
      const markerDescription = [
        titulo || 'Ocorrência',
        marker.categoria ? `Tipo: ${marker.categoria}` : null,
        `Status: ${statusText}`,
        marker.endereco || marker.bairro || `Latitude ${Number(lat).toFixed(5)}, longitude ${Number(lng).toFixed(5)}`,
        marker.descricao || null,
      ].filter(Boolean).join('. ');
      const popupContent = document.createElement('div');
      popupContent.textContent = markerDescription;
      const mapMarker = L.marker([lat, lng], {
        icon,
        title: markerDescription,
        alt: markerDescription,
      }).addTo(layerGroup.current);
      mapMarker.bindPopup(popupContent);
      if (onMarkerClick) {
        mapMarker.on('click', () => onMarkerClick(marker));
      }
      markersById.current.set(String(marker.id), mapMarker);
    });
  }, [markers, onMarkerClick]);

  // Ao escolher uma ocorrência na lista, aproxima e abre o marcador no mapa.
  useEffect(() => {
    if (focusMarkerId == null || !mapRef.current) return;
    const mapMarker = markersById.current.get(String(focusMarkerId));
    if (!mapMarker) return;
    mapRef.current.flyTo(mapMarker.getLatLng(), 17, { duration: 0.6 });
    mapMarker.openPopup();
  }, [focusMarkerId, markers]);

  return (
    <div ref={containerRef} role="region" aria-label="Mapa de ocorrências. Use os controles de zoom ou consulte a lista acessível ao lado." style={{ height, width: '100%', zIndex: 0 }} className="relative isolate z-0" />
  );
}
