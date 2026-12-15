// Starts an isolated MongoDB replica set for tests.
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import User from '../models/users.js';
import initialUsers from '../mockData/users.js';

let mongoServer;

export const mochaHooks = {
  async beforeAll() {
    this.timeout(120000);

    process.env.NODE_ENV = 'test';
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

    mongoServer = await MongoMemoryReplSet.create({
      replSet: { count: 1 },
    });

    await mongoose.connect(mongoServer.getUri());

    for (const u of initialUsers) {
      await User.create({
        username: u.username,
        email: u.email,
        passwordHash: await bcrypt.hash(u.password, 10),
      });
    }
    process.env.NODE_ENV = 'test';
    delete process.env.GOOGLE_PLACES_API_KEY;
  },

  async afterAll() {
    await mongoose.disconnect();

    if (mongoServer) {
      await mongoServer.stop();
    }
  },
};
