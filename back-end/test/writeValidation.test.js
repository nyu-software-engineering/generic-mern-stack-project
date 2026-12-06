import { expect } from 'chai';
import request from 'supertest';
import app from '../app.js';
import User from '../models/users.js';

describe('Profile and hotel comparison writes', () => {
  const username = 'validation-traveler';
  const email = 'validation-traveler@example.com';
  const password = 'validation-password';
  const comparisonUrl = '/api/hotels/comparison';
  let agent;

  before(async () => {
    await request(app).post('/api/auth/signup').send({ username, email, password }).expect(201);
    agent = request.agent(app);
    await agent.post('/api/auth/login').send({ email, password }).expect(200);
  });

  it('requires authentication for profile writes and comparison access', async () => {
    await request(app).patch('/api/profile').send({ displayName: 'Traveler' }).expect(401);
    await request(app).put(comparisonUrl).send({ hotelIds: ['1', '2'] }).expect(401);
    await request(app).get(comparisonUrl).expect(401);
  });

  it('trims and saves the display name for the signed-in user', async () => {
    await agent.patch('/api/profile')
      .send({ displayName: '  Jane Traveler  ', email: 'wrong@example.com', username: 'testuser' })
      .expect(200, { displayName: 'Jane Traveler' });

    const profile = await agent.get('/api/auth/me').expect(200);
    expect(profile.body.user).to.deep.equal({ username, email, displayName: 'Jane Traveler' });
    const otherUser = await User.findOne({ username: 'testuser' });
    expect(otherUser.displayName).to.equal('');
  });

  it('returns 400 for invalid names and preserves the stored profile', async () => {
    await agent.patch('/api/profile').send({ displayName: 'Existing name' }).expect(200);
    const invalidNames = [undefined, null, '   ', 42, 'a'.repeat(81), '😀'.repeat(41)];
    for (const displayName of invalidNames) {
      await agent.patch('/api/profile').send({ displayName }).expect(400);
    }
    const user = await User.findOne({ username });
    expect(user.displayName).to.equal('Existing name');
  });

  it('saves ordered hotel IDs, isolates lists by account, and supports clearing', async () => {
    const initial = await agent.get(comparisonUrl).expect(200);
    expect(initial.body.hotelIds).to.deep.equal([]);

    const saved = await agent.put(comparisonUrl).send({ hotelIds: [' 2 ', '1'] }).expect(200);
    expect(saved.body.hotelIds).to.deep.equal(['2', '1']);
    await agent.get(comparisonUrl).expect(200, saved.body);

    const otherUser = await User.findOne({ username: 'testuser' });
    expect(otherUser.comparisonHotelIds).to.deep.equal([]);
    const cleared = await agent.put(comparisonUrl).send({ hotelIds: [] }).expect(200);
    expect(cleared.body.hotelIds).to.deep.equal([]);
    await agent.get(comparisonUrl).expect(200, cleared.body);
  });

  it('rejects invalid comparisons without partially updating stored hotel IDs', async () => {
    await agent.put(comparisonUrl).send({ hotelIds: ['1', '2'] }).expect(200);
    const invalidLists = [
      undefined,
      '1',
      ['3', 4],
      ['3', {}],
      ['3', ' '],
      ['3', ' 3 '],
      ['3', 'unknown'],
      ['1', '2', '3', '4', '5', '6'],
    ];
    for (const hotelIds of invalidLists) {
      await agent.put(comparisonUrl).send({ hotelIds }).expect(400);
    }
    const user = await User.findOne({ username });
    expect(user.comparisonHotelIds).to.deep.equal(['1', '2']);
  });

  it('checks that Google places are hotels and persists only their IDs', async () => {
    const previousApiKey = process.env.GOOGLE_PLACES_API_KEY;
    const originalFetch = globalThis.fetch;
    process.env.GOOGLE_PLACES_API_KEY = 'test-key';
    globalThis.fetch = async (url, options) => {
      if (typeof url !== 'string' || !url.startsWith('https://places.googleapis.com/v1/places/')) {
        return originalFetch(url, options);
      }
      const id = new URL(url).pathname.split('/').pop();
      if (id === 'ProviderUnavailable') return new Response(null, { status: 503 });
      return Response.json({
        id,
        displayName: { text: 'Example Place' },
        formattedAddress: 'Example Address',
        types: [id === 'NotAHotel' ? 'restaurant' : 'hotel'],
      });
    };

    try {
      const hotelIds = ['google-TestPlace', '1'];
      const saved = await agent.put(comparisonUrl).send({ hotelIds }).expect(200);
      expect(saved.body.hotelIds).to.deep.equal(hotelIds);
      const details = await agent.get('/api/hotels/google-TestPlace').expect(200);
      expect(details.body.hotel.name).to.equal('Example Place');

      await agent.put(comparisonUrl).send({ hotelIds: ['google-NotAHotel'] }).expect(400);
      await agent.put(comparisonUrl).send({ hotelIds: ['google-ProviderUnavailable'] }).expect(502);
      const user = await User.findOne({ username }).lean();
      expect(user.comparisonHotelIds).to.deep.equal(hotelIds);
      expect(JSON.stringify(user)).not.to.include('Example Address');
    } finally {
      globalThis.fetch = originalFetch;
      if (previousApiKey === undefined) delete process.env.GOOGLE_PLACES_API_KEY;
      else process.env.GOOGLE_PLACES_API_KEY = previousApiKey;
    }
  });
});
