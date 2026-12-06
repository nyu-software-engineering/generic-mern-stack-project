
import { use, expect } from 'chai';
import { default as chaiHttp, request } from 'chai-http';
import app from '../app.js';
import Bookings from '../models/currentBookings.js';
import StayedHotel from '../models/stayedHotels.js';

use(chaiHttp);

describe('Profile API', () => {
  let agent;

  beforeEach(async () => {
    await StayedHotel.deleteMany({});
    await Bookings.deleteMany({
      username: { $in: ['testuser', 'profile-test-other'] },
      hotelId: /^profile-test-/,
    });

    agent = request.agent(app);

    const login = await agent
      .post('/api/auth/login')
      .send({
        email: 'test@hotelplanner.com',
        password: 'password123',
      });

    expect(login.status).to.equal(200);

    await Bookings.create([
      {
        username: 'testuser',
        hotelId: 'profile-test-1',
        name: 'Completed Hotel',
        location: 'New York',
        checkOut: '2020-01-10',
      },
      {
        username: 'testuser',
        hotelId: 'profile-test-2',
        name: 'Future Hotel',
        checkOut: '2099-01-10',
      },
      {
        username: 'testuser',
        hotelId: 'profile-test-3',
        name: 'Hotel Without Date',
      },
      {
        username: 'profile-test-other',
        hotelId: 'profile-test-4',
        name: 'Another User Hotel',
        checkOut: '2020-01-10',
      },
    ]);
  });

  afterEach(async () => {
    await StayedHotel.deleteMany({});
    await Bookings.deleteMany({
      username: { $in: ['testuser', 'profile-test-other'] },
      hotelId: /^profile-test-/,
    });

    agent.close();
  });

  it('returns 401 without authentication', async () => {
    const response = await request.execute(app)
      .get('/api/profile/stays');

    expect(response.status).to.equal(401);
  });

  it('automatically saves completed bookings', async () => {
    const response = await agent.get('/api/profile/stays');

    expect(response.status).to.equal(200);
    expect(response.body.map((stay) => stay.hotelId))
      .to.include('profile-test-1');

    const stay = await StayedHotel.findOne({
      username: 'testuser',
      hotelId: 'profile-test-1',
    });

    expect(stay).to.not.be.null;
  });

  it('does not save future or undated bookings', async () => {
    await agent.get('/api/profile/stays');

    const stays = await StayedHotel.find({
      hotelId: { $in: ['profile-test-2', 'profile-test-3'] },
    });

    expect(stays).to.have.lengthOf(0);
  });

  it('does not create duplicate stays', async () => {
    await agent.get('/api/profile/stays');
    await agent.get('/api/profile/stays');

    const count = await StayedHotel.countDocuments({
      username: 'testuser',
      hotelId: 'profile-test-1',
    });

    expect(count).to.equal(1);
  });

  it('only returns stays for the logged-in user', async () => {
    const response = await agent.get('/api/profile/stays');

    expect(response.status).to.equal(200);

    response.body.forEach((stay) => {
      expect(stay.user).to.equal('testuser');
    });
  });

  it('returns the correct stay structure', async () => {
    const response = await agent.get('/api/profile/stays');

    expect(response.status).to.equal(200);

    const stay = response.body.find(
      (item) => item.hotelId === 'profile-test-1'
    );

    expect(stay).to.have.all.keys(
      'id', 'user', 'hotelId', 'hotel', 'city', 'date'
    );

    expect(stay.date).to.equal('2020-01-10');
    expect(stay.hotel).to.equal('Completed Hotel');
  });

  it('blocks access after logout', async () => {
    await agent.post('/api/auth/logout');

    const response = await agent.get('/api/profile/stays');

    expect(response.status).to.equal(401);
  });
});
