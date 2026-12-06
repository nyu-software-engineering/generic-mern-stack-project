const placeFields = ['id', 'displayName', 'formattedAddress', 'attributions'];
const cityQueries = new Map([
  ['paris', 'hotels in Paris, France'],
  ['new york', 'hotels in New York City, USA'],
]);

export const googleHotelPrefix = 'google-';
export const hotelSearchLimit = 5;

async function requestPlaceData(apiKey, path, fields, body) {
  const response = await fetch(`https://places.googleapis.com/v1/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': fields.join(','),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    const error = new Error('Google Places request failed');
    error.status = response.status;
    throw error;
  }

  return response.json();
}

function toHotel(place) {
  return {
    id: `${googleHotelPrefix}${place.id}`,
    name: place.displayName.text,
    location: place.formattedAddress ?? '',
    source: 'google',
    attributions: place.attributions ?? [],
  };
}

function isHotelPlace(place) {
  return typeof place?.id === 'string' && place.id &&
    typeof place.displayName?.text === 'string' && place.displayName.text.trim() &&
    Array.isArray(place.types) &&
    (place.types.includes('lodging') || place.types.includes('hotel'));
}

export async function searchGoogleHotels(apiKey, query) {
  const { places = [] } = await requestPlaceData(
    apiKey,
    'places:searchText',
    [...placeFields, 'types'].map((field) => `places.${field}`),
    {
      textQuery: cityQueries.get(query.toLowerCase()) ?? query,
      includedType: 'hotel',
      strictTypeFiltering: true,
      pageSize: hotelSearchLimit,
    },
  );

  return places
    .filter(isHotelPlace)
    .slice(0, hotelSearchLimit)
    .map(toHotel);
}

export async function getGoogleHotel(apiKey, placeId) {
  const place = await requestPlaceData(
    apiKey,
    `places/${encodeURIComponent(placeId)}`,
    [...placeFields, 'googleMapsUri', 'types'],
  );
  if (!isHotelPlace(place)) {
    const error = new Error('Hotel not found');
    error.status = 404;
    throw error;
  }
  return { ...toHotel(place), googleMapsUri: place.googleMapsUri };
}
