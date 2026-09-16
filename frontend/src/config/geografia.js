// Limite operacional do município de Sorocaba (SP).
// Mantém o mapa e as buscas dentro do território atendido pela plataforma.
export const SOROCABA_LIMITES = {
  minLatitude: -23.5834,
  maxLatitude: -23.3500,
  minLongitude: -47.6000,
  maxLongitude: -47.2833,
};

export const SOROCABA_BOUNDS = [
  [SOROCABA_LIMITES.minLatitude, SOROCABA_LIMITES.minLongitude],
  [SOROCABA_LIMITES.maxLatitude, SOROCABA_LIMITES.maxLongitude],
];

export function ficaEmSorocaba(latitude, longitude) {
  const lat = Number(latitude);
  const lng = Number(longitude);
  return Number.isFinite(lat) && Number.isFinite(lng)
    && lat >= SOROCABA_LIMITES.minLatitude && lat <= SOROCABA_LIMITES.maxLatitude
    && lng >= SOROCABA_LIMITES.minLongitude && lng <= SOROCABA_LIMITES.maxLongitude;
}
