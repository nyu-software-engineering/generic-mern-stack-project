// Root hooks: every test file runs against a throwaway in-memory MongoDB.
// Collections are reset before each test so tests never share state.

import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { seedUsers, seedListings, seedConversations } from "../../db.js";
import SavedList from "../../models/SavedList.js";
import Review from "../../models/Review.js";

process.env.JWT_SECRET ||= "test-secret-for-mocha-only";

let mongod;

export const mochaHooks = {

    async beforeAll() {
        this.timeout(60000);

        mongod = await MongoMemoryServer.create();
        await mongoose.connect(mongod.getUri());
        await mongoose.connection.syncIndexes();
    },

    async beforeEach() {
        await SavedList.deleteMany({});
        await Review.deleteMany({});

        await seedUsers();
        await seedListings();
        await seedConversations();
    },

    async afterAll() {
        await mongoose.disconnect();
        await mongod?.stop();
    },

};