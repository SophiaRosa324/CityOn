// Limite operacional do município de Sorocaba (SP).
const SOROCABA_LIMITES = Object.freeze({
  minLatitude: -23.5834,
  maxLatitude: -23.3500,
  minLongitude: -47.6000,
  maxLongitude: -47.2833,
});

function ficaEmSorocaba(latitude, longitude) {
  const lat = Number(latitude);
  const lng = Number(longitude);
  return Number.isFinite(lat) && Number.isFinite(lng)
    && lat >= SOROCABA_LIMITES.minLatitude && lat <= SOROCABA_LIMITES.maxLatitude
    && lng >= SOROCABA_LIMITES.minLongitude && lng <= SOROCABA_LIMITES.maxLongitude;
}

module.exports = { SOROCABA_LIMITES, ficaEmSorocaba };
