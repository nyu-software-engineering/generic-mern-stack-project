import mongoose from 'mongoose';
import { use, expect } from 'chai';
import { default as chaiHttp, request } from 'chai-http';
import app from '../app.js';
import Bookings from '../models/currentBookings.js';
import StayedHotel from '../models/stayedHotels.js';
import User from '../models/users.js';
import SavedHotel from '../models/savedHotels.js';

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

    const login = await agent.post('/api/auth/login').send({
      email: 'test@hotelplanner.com',
      password: 'password123',
    });

    expect(login.status).to.equal(200);

    await Bookings.create([
      {
        username: 'testuser',
        hotelId: 'profile-test-1',
        name: 'Completed Hotel',
        description: 'Quiet room',
        location: 'New York',
        checkIn: '2020-01-07',
        checkOut: '2020-01-10',
      },
      {
        username: 'testuser',
        hotelId: 'profile-test-2',
        name: 'Future Hotel',
        checkIn: '2099-01-07',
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
    const response = await request.execute(app).get('/api/profile/stays');

    expect(response.status).to.equal(401);
  });

  it('automatically saves completed bookings', async () => {
    const response = await agent.get('/api/profile/stays');

    expect(response.status).to.equal(200);
    expect(response.body.map((stay) => stay.hotelId)).to.include(
      'profile-test-1',
    );

    const stay = await StayedHotel.findOne({
      username: 'testuser',
      hotelId: 'profile-test-1',
    });

    expect(stay).to.not.be.null;
  });

  it('keeps notes when manually archiving a booking', async () => {
    await Bookings.updateOne(
      { username: 'testuser', hotelId: 'profile-test-2' },
      { description: 'Late check-in' },
    );

    const response = await agent.post('/api/bookings/profile-test-2/archive');

    expect(response.status).to.equal(200);

    const stays = await agent.get('/api/profile/stays');
    expect(stays.status).to.equal(200);

    const stay = stays.body.find((item) => item.hotelId === 'profile-test-2');

    expect(stay.description).to.equal('Late check-in');
  });

  it('keeps dates when automatically archiving a booking', async () => {
    const response = await agent.get('/api/profile/stays');
    expect(response.status).to.equal(200);

    const stay = response.body.find(
      (item) => item.hotelId === 'profile-test-1',
    );

    expect(stay.checkIn).to.equal('2020-01-07');
    expect(stay.checkOut).to.equal('2020-01-10');
  });

  it('keeps dates when manually archiving a booking', async () => {
    const response = await agent.post('/api/bookings/profile-test-2/archive');
    expect(response.status).to.equal(200);

    const stays = await agent.get('/api/profile/stays');
    expect(stays.status).to.equal(200);

    const stay = stays.body.find((item) => item.hotelId === 'profile-test-2');

    expect(stay.checkIn).to.equal('2099-01-07');
    expect(stay.checkOut).to.equal('2099-01-10');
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

  it('removes a selected stay from the history', async () => {
    const stays = await agent.get('/api/profile/stays');
    const stay = stays.body.find((item) => item.hotelId === 'profile-test-1');
    const response = await agent.delete(`/api/profile/stays/${stay.id}`);
    expect(response.status).to.equal(200);

    const remaining = await agent.get('/api/profile/stays');
    expect(remaining.body.map((item) => item.id)).to.not.include(stay.id);
  });

  it('does not delete another user’s stay or allow unauthenticated deletion', async () => {
    const booking = await Bookings.findOne({ hotelId: 'profile-test-4' });
    const stay = await StayedHotel.create({
      bookingId: booking._id,
      username: 'profile-test-other',
      hotelId: booking.hotelId,
      name: booking.name,
      date: '2020-01-10',
    });

    const path = `/api/profile/stays/${stay._id}`;
    expect((await request.execute(app).delete(path)).status).to.equal(401);
    expect((await agent.delete(path)).status).to.equal(404);
    expect(await StayedHotel.exists({ _id: stay._id })).to.not.be.null;
  });

  it('saves and updates a stay rating', async () => {
    const stays = await agent.get('/api/profile/stays');
    const stay = stays.body.find((item) => item.hotelId === 'profile-test-1');

    const path = `/api/profile/stays/${stay.id}/rating`;

    const response = await agent.patch(path).send({ rating: 4 });
    expect(response.status).to.equal(200);
    expect(response.body.rating).to.equal(4);

    const updated = await agent.patch(path).send({ rating: 5 });
    expect(updated.status).to.equal(200);

    const result = await agent.get('/api/profile/stays');
    expect(result.body.find((item) => item.id === stay.id).rating).to.equal(5);
  });

  it('rejects invalid ratings', async () => {
    const stays = await agent.get('/api/profile/stays');
    const stay = stays.body.find((item) => item.hotelId === 'profile-test-1');

    for (const rating of [0, 6, 2.5, '4', null]) {
      const response = await agent
        .patch(`/api/profile/stays/${stay.id}/rating`)
        .send({ rating });

      expect(response.status).to.equal(400);
    }
  });

  it('only allows users to rate their own stays', async () => {
    const booking = await Bookings.findOne({ hotelId: 'profile-test-4' });

    const stay = await StayedHotel.create({
      bookingId: booking._id,
      username: 'profile-test-other',
      hotelId: booking.hotelId,
      name: booking.name,
      date: '2020-01-10',
    });

    const path = `/api/profile/stays/${stay._id}/rating`;

    const response = await agent.patch(path).send({ rating: 5 });
    expect(response.status).to.equal(404);

    const unauthenticated = await request
      .execute(app)
      .patch(path)
      .send({ rating: 5 });

    expect(unauthenticated.status).to.equal(401);
  });

  it('returns the correct stay structure', async () => {
    const response = await agent.get('/api/profile/stays');

    expect(response.status).to.equal(200);

    const stay = response.body.find(
      (item) => item.hotelId === 'profile-test-1',
    );

    expect(stay).to.have.all.keys(
      'id',
      'user',
      'hotelId',
      'hotel',
      'city',
      'date',
      'description',
      'checkIn',
      'checkOut',
      'rating',
    );

    expect(stay.date).to.equal('2020-01-10');
    expect(stay.hotel).to.equal('Completed Hotel');
    expect(stay.description).to.equal('Quiet room');
    expect(stay.rating).to.equal(null);
  });

  it('blocks access after logout', async () => {
    await agent.post('/api/auth/logout');

    const response = await agent.get('/api/profile/stays');

    expect(response.status).to.equal(401);
  });
});

describe('Profile Update API', () => {
  let agent;

  const originalUsername = 'profile-edit-test';
  const updatedUsername = 'profile-edit-updated';
  const originalEmail = 'profile-edit@example.com';
  const updatedEmail = 'profile-updated@example.com';

  const validUpdate = {
    username: updatedUsername,
    email: updatedEmail,
    currentPassword: 'password123',
  };

  beforeEach(async () => {
    agent = request.agent(app);

    const signup = await agent.post('/api/auth/signup').send({
      username: originalUsername,
      email: originalEmail,
      password: 'password123',
    });

    expect(signup.status).to.equal(201);

    const login = await agent.post('/api/auth/login').send({
      email: originalEmail,
      password: 'password123',
    });

    expect(login.status).to.equal(200);
  });

  afterEach(async () => {
    const filter = {
      username: {
        $in: [originalUsername, updatedUsername],
      },
    };

    await User.deleteMany(filter);
    await SavedHotel.deleteMany(filter);
    await Bookings.deleteMany(filter);
    await StayedHotel.deleteMany(filter);

    agent.close();
  });

  it('updates username and email successfully', async () => {
    const response = await agent.patch('/api/profile').send(validUpdate);

    expect(response.status).to.equal(200);
    expect(response.body.user.username).to.equal(updatedUsername);
    expect(response.body.user.email).to.equal(updatedEmail);

    const user = await User.findOne({
      username: updatedUsername,
    });

    expect(user.email).to.equal(updatedEmail);
    expect(response.body.user).to.not.have.property('passwordHash');
  });

  it('rejects unauthenticated profile updates', async () => {
    const response = await request
      .execute(app)
      .patch('/api/profile')
      .send(validUpdate);

    expect(response.status).to.equal(401);
  });

  it('rejects an invalid email', async () => {
    const response = await agent.patch('/api/profile').send({
      ...validUpdate,
      email: 'invalid-email',
    });

    expect(response.status).to.equal(400);
  });

  it('rejects an empty username', async () => {
    const response = await agent.patch('/api/profile').send({
      ...validUpdate,
      username: '',
    });

    expect(response.status).to.equal(400);
  });

  it('rejects an incorrect current password', async () => {
    const response = await agent.patch('/api/profile').send({
      ...validUpdate,
      currentPassword: 'wrong-password',
    });

    expect(response.status).to.equal(401);
  });

  it('rejects a duplicate username', async () => {
    const response = await agent.patch('/api/profile').send({
      ...validUpdate,
      username: 'testuser',
    });

    expect(response.status).to.equal(400);
  });

  it('rejects a duplicate email', async () => {
    const response = await agent.patch('/api/profile').send({
      ...validUpdate,
      email: 'test@hotelplanner.com',
    });

    expect(response.status).to.equal(400);
  });

  it('returns updated information after saving', async () => {
    const update = await agent.patch('/api/profile').send(validUpdate);

    expect(update.status).to.equal(200);

    const response = await agent.get('/api/auth/me');

    expect(response.status).to.equal(200);
    expect(response.body.user.username).to.equal(updatedUsername);
    expect(response.body.user.email).to.equal(updatedEmail);
  });

  it('allows login with the updated email', async () => {
    const update = await agent.patch('/api/profile').send(validUpdate);

    expect(update.status).to.equal(200);

    await agent.post('/api/auth/logout');

    const oldLogin = await agent.post('/api/auth/login').send({
      email: originalEmail,
      password: 'password123',
    });

    expect(oldLogin.status).to.equal(401);

    const newLogin = await agent.post('/api/auth/login').send({
      email: updatedEmail,
      password: 'password123',
    });

    expect(newLogin.status).to.equal(200);
  });

  it('allows users to change their password', async () => {
    const response = await agent.patch('/api/profile').send({
      ...validUpdate,
      newPassword: 'newpassword123',
    });

    expect(response.status).to.equal(200);

    await agent.post('/api/auth/logout');

    const oldLogin = await agent.post('/api/auth/login').send({
      email: updatedEmail,
      password: 'password123',
    });

    expect(oldLogin.status).to.equal(401);

    const newLogin = await agent.post('/api/auth/login').send({
      email: updatedEmail,
      password: 'newpassword123',
    });

    expect(newLogin.status).to.equal(200);
  });

  it('rejects a short new password', async () => {
    const response = await agent.patch('/api/profile').send({
      ...validUpdate,
      newPassword: '123',
    });

    expect(response.status).to.equal(400);
  });

  it('preserves hotel data after changing username', async () => {
    await SavedHotel.create({
      username: originalUsername,
      hotelId: 'profile-edit-hotel',
      name: 'Saved Test Hotel',
    });

    await Bookings.create({
      username: originalUsername,
      hotelId: 'profile-edit-booking',
      name: 'Booked Test Hotel',
      checkOut: '2099-01-10',
    });

    await StayedHotel.create({
      bookingId: new mongoose.Types.ObjectId(),
      username: originalUsername,
      hotelId: 'profile-edit-stay',
      name: 'Stayed Test Hotel',
      date: '2020-01-10',
    });

    const response = await agent.patch('/api/profile').send(validUpdate);

    expect(response.status).to.equal(200);

    for (const Model of [SavedHotel, Bookings, StayedHotel]) {
      const updated = await Model.countDocuments({
        username: updatedUsername,
      });

      const old = await Model.countDocuments({
        username: originalUsername,
      });

      expect(updated).to.equal(1);
      expect(old).to.equal(0);
    }

    const saved = await agent.get('/api/saved');
    expect(saved.status).to.equal(200);
    expect(saved.body.map((hotel) => hotel.id)).to.include(
      'profile-edit-hotel',
    );

    const bookings = await agent.get('/api/bookings');
    expect(bookings.status).to.equal(200);
    expect(bookings.body.map((hotel) => hotel.id)).to.include(
      'profile-edit-booking',
    );

    const stays = await agent.get('/api/profile/stays');
    expect(stays.status).to.equal(200);
    expect(stays.body.map((hotel) => hotel.hotelId)).to.include(
      'profile-edit-stay',
    );
  });

  it('invalidates the old session after profile update', async () => {
    const oldAgent = request.agent(app);

    try {
      const login = await oldAgent.post('/api/auth/login').send({
        email: originalEmail,
        password: 'password123',
      });

      expect(login.status).to.equal(200);

      const update = await agent.patch('/api/profile').send(validUpdate);

      expect(update.status).to.equal(200);

      const response = await oldAgent.get('/api/auth/me');

      expect(response.status).to.equal(401);
    } finally {
      oldAgent.close();
    }
  });
});
