// Starts a MongoDB instance so tests never touch the Atlas database.
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { MongoMemoryServer } from 'mongodb-memory-server';
import User from '../models/users.js';
import initialUsers from '../mockData/users.js';

delete process.env.GOOGLE_PLACES_API_KEY;

let mongoServer;

export const mochaHooks = {
  // runs once, before any test file
  async beforeAll() {
    this.timeout(120000);

    process.env.NODE_ENV = 'test';
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());

    for (const u of initialUsers) {
      await User.create({
        username: u.username,
        email: u.email,
        passwordHash: await bcrypt.hash(u.password, 10),
      });
    }
  },

  async afterAll() {
    await mongoose.disconnect();
    await mongoServer.stop();
  },
};
