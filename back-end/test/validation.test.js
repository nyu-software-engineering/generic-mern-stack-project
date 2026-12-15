import { expect } from 'chai';
import request from 'supertest';
import app from '../app.js';
import User from '../models/users.js';
import SavedHotel from '../models/savedHotels.js';

describe('Existing API validation', () => {
  describe('POST /api/auth/signup', () => {
    const signup = {
      username: 'validation-traveler',
      email: 'validation-traveler@example.com',
      password: 'validation-password',
    };

    it('rejects a short password', async () => {
      const count = await User.countDocuments();

      await request(app)
        .post('/api/auth/signup')
        .send({ ...signup, password: 'short' })
        .expect(400);

      expect(await User.countDocuments()).to.equal(count);
    });

    for (const field of Object.keys(signup)) {
      it(`rejects a missing ${field} before creating a user`, async () => {
        const payload = { ...signup };
        delete payload[field];
        const count = await User.countDocuments();

        await request(app).post('/api/auth/signup').send(payload).expect(400);

        expect(await User.countDocuments()).to.equal(count);
      });
    }
  });

  describe('GET /api/hotels/search', () => {
    const search = '/api/hotels/search';

    it('rejects a missing, whitespace-only, or repeated search query', async () => {
      await request(app).get(search).expect(400);
      await request(app).get(search).query({ q: '   ' }).expect(400);
      await request(app).get(`${search}?q=New%20York&q=Paris`).expect(400);
    });
  });

  describe('POST /api/saved', () => {
    const username = 'testuser';
    let agent;

    before(async () => {
      agent = request.agent(app);
      await agent.post('/api/auth/login')
        .send({ email: 'test@hotelplanner.com', password: 'password123' })
        .expect(200);
    });

    it('rejects a missing ID, an invalid name, and a non-string optional field', async () => {
      const hotelId = 'invalid-validation-hotel';
      const invalidHotels = [
        { name: 'Example Hotel' },
        { id: hotelId, name: '   ' },
        { id: hotelId, name: 42 },
        { id: hotelId, name: 'Example Hotel', location: { city: 'Boston' } },
      ];
      const count = await SavedHotel.countDocuments({ username });

      for (const hotel of invalidHotels) {
        await agent.post('/api/saved').send(hotel).expect(400);
      }
      expect(await SavedHotel.countDocuments({ username })).to.equal(count);
    });
  });
});
