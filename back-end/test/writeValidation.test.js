import { expect } from 'chai';
import request from 'supertest';
import app from '../app.js';
import User from '../models/users.js';

describe('Profile write validation', () => {
  const username = 'validation-traveler';
  const email = 'validation-traveler@example.com';
  const password = 'validation-password';
  let agent;

  before(async () => {
    await request(app).post('/api/auth/signup').send({ username, email, password }).expect(201);
    agent = request.agent(app);
    await agent.post('/api/auth/login').send({ email, password }).expect(200);
  });

  it('requires authentication for profile writes', async () => {
    await request(app).patch('/api/profile').send({ displayName: 'Traveler' }).expect(401);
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
});
