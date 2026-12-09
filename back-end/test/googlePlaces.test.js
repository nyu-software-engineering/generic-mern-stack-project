import { expect } from 'chai';
import { getGoogleHotel, searchGoogleHotels } from '../src/googlePlaces.js';

describe('Google Places hotels', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('searches for hotels, filters invalid results, and limits the mapped results', async () => {
    let request;
    let calls = 0;
    globalThis.fetch = async (url, options) => {
      calls += 1;
      request = { url, ...options };
      return {
        ok: true,
        json: async () => ({
          places: [
            { id: 'one', displayName: { text: 'Hotel One' }, formattedAddress: 'Paris', attributions: [{ provider: 'Example' }], types: ['hotel'] },
            { id: 'two', displayName: { text: 'Hotel Two' }, types: ['lodging'] },
            { id: 'three', displayName: { text: 'Three' }, types: ['hotel'] },
            { id: 'four', displayName: { text: 'Four' }, types: ['hotel'] },
            { id: 'five', displayName: { text: 'Five' }, types: ['hotel'] },
            { id: 'six', displayName: { text: 'Six' }, types: ['hotel'] },
            { id: 'restaurant', displayName: { text: 'Restaurant' }, types: ['restaurant'] },
            { displayName: { text: 'Missing ID' }, types: ['hotel'] },
            { id: 'missing-name', types: ['hotel'] },
            { id: 'missing-type', displayName: { text: 'No Type' } },
          ],
        }),
      };
    };

    const hotels = await searchGoogleHotels('test-key', 'Paris');

    expect(request.url).to.equal('https://places.googleapis.com/v1/places:searchText');
    expect(request.method).to.equal('POST');
    expect(request.headers['X-Goog-Api-Key']).to.equal('test-key');
    expect(request.headers['X-Goog-FieldMask']).to.equal('places.id,places.displayName,places.formattedAddress,places.attributions,places.types');
    expect(JSON.parse(request.body)).to.deep.equal({ textQuery: 'hotels in Paris, France', includedType: 'hotel', strictTypeFiltering: true, pageSize: 5 });
    expect(hotels).to.have.length(5);
    expect(calls).to.equal(1);
    expect(hotels[0]).to.deep.equal({ id: 'google-one', name: 'Hotel One', location: 'Paris', source: 'google', attributions: [{ provider: 'Example' }] });
    expect(hotels[1]).to.deep.equal({ id: 'google-two', name: 'Hotel Two', location: '', source: 'google', attributions: [] });
  });

  it('uses the supplied query and handles an empty search response', async () => {
    const queries = [];
    globalThis.fetch = async (url, options) => {
      queries.push(JSON.parse(options.body).textQuery);
      return { ok: true, json: async () => ({}) };
    };

    expect(await searchGoogleHotels('test-key', 'Berlin')).to.deep.equal([]);
    expect(queries).to.deep.equal(['Berlin', 'hotels in Berlin']);
  });

  it('retries an empty country search and returns the hotels', async () => {
    const queries = [];
    globalThis.fetch = async (url, options) => {
      queries.push(JSON.parse(options.body).textQuery);
      return { ok: true, json: async () => ({ places: queries.length === 1 ? [] : [{ id: 'madrid', displayName: { text: 'Madrid Hotel' }, types: ['hotel'] }] }) };
    };
    const hotels = await searchGoogleHotels('test-key', 'Spain');
    expect(queries).to.deep.equal(['Spain', 'hotels in Spain']);
    expect(hotels.map((hotel) => hotel.id)).to.deep.equal(['google-madrid']);
  });

  it('does not retry an explicit hotel query', async () => {
    let calls = 0;
    globalThis.fetch = async () => { calls += 1; return { ok: true, json: async () => ({ places: [] }) }; };
    expect(await searchGoogleHotels('test-key', 'hotels in Spain')).to.deep.equal([]);
    expect(calls).to.equal(1);
  });

  it('expands the New York city query', async () => {
    const queries = [];
    globalThis.fetch = async (url, options) => {
      queries.push(JSON.parse(options.body).textQuery);
      return { ok: true, json: async () => ({ places: [] }) };
    };

    await searchGoogleHotels('test-key', 'NEW YORK');
    expect(queries[0]).to.equal('hotels in New York City, USA');
  });

  it('fetches hotel details and returns the Google Maps link', async () => {
    let request;
    globalThis.fetch = async (url, options) => {
      request = { url, ...options };
      return { ok: true, json: async () => ({ id: 'place/id', displayName: { text: 'Example Hotel' }, formattedAddress: 'New York', googleMapsUri: 'https://maps.google.com/example' }) };
    };

    const hotel = await getGoogleHotel('test-key', 'place/id');

    expect(request.url).to.equal('https://places.googleapis.com/v1/places/place%2Fid');
    expect(request.method).to.equal('GET');
    expect(request.headers['X-Goog-FieldMask']).to.equal('id,displayName,formattedAddress,attributions,googleMapsUri');
    expect(request.body).to.equal(undefined);
    expect(hotel).to.deep.equal({ id: 'google-place/id', name: 'Example Hotel', location: 'New York', source: 'google', attributions: [], googleMapsUri: 'https://maps.google.com/example' });
  });

  it('propagates the Google response status on an unsuccessful request', async () => {
    globalThis.fetch = async () => ({ ok: false, status: 429 });

    try {
      await searchGoogleHotels('test-key', 'Paris');
      expect.fail('Expected the Google Places request to fail');
    } catch (error) {
      expect(error.message).to.equal('Google Places request failed');
      expect(error.status).to.equal(429);
    }
  });
});
