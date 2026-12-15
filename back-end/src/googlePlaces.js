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

export async function searchGoogleHotels(apiKey, query) {
  async function search(textQuery) {
    const { places = [] } = await requestPlaceData(
      apiKey,
      'places:searchText',
      [...placeFields, 'types'].map((field) => `places.${field}`),
      { textQuery, includedType: 'hotel', strictTypeFiltering: true, pageSize: hotelSearchLimit },
    );

    return places
      .filter((place) => place.id && place.displayName?.text &&
        (place.types?.includes('lodging') || place.types?.includes('hotel')))
      .slice(0, hotelSearchLimit)
      .map(toHotel);
  }

  const hotels = await search(cityQueries.get(query.toLowerCase()) ?? query);
  if (hotels.length > 0 || /^hotels?\s+in\s+/i.test(query)) return hotels;
  return search(`hotels in ${query}`);
}

export async function getGoogleHotel(apiKey, placeId) {
  const place = await requestPlaceData(
    apiKey,
    `places/${encodeURIComponent(placeId)}`,
    [...placeFields, 'googleMapsUri'],
  );
  return { ...toHotel(place), googleMapsUri: place.googleMapsUri };
}
