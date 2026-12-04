import { expect } from "chai";
import mongoose from "mongoose";
import { connectDatabase, disconnectDatabase } from "../src/db/connection.js";

// The connection module is exercised with the mongoose entry points
// stubbed, the same pattern the other MongoDB tests use, so the suite
// needs no running database. What is checked here is the wiring: the
// configured URI is what mongoose connects with, and disconnecting goes
// through mongoose as well.
describe("database connection (#162)", function () {
  const originalConnect = mongoose.connect;
  const originalDisconnect = mongoose.disconnect;

  let connectedWith;
  let disconnectCalls;

  beforeEach(function () {
    connectedWith = undefined;
    disconnectCalls = 0;
    mongoose.connect = async (uri) => {
      connectedWith = uri;
      return mongoose.connection;
    };
    mongoose.disconnect = async () => {
      disconnectCalls += 1;
    };
  });

  afterEach(function () {
    mongoose.connect = originalConnect;
    mongoose.disconnect = originalDisconnect;
  });

  it("connects with the URI it is given", async function () {
    await connectDatabase("mongodb://localhost:27017/doin-test");
    expect(connectedWith).to.equal("mongodb://localhost:27017/doin-test");
  });

  it("disconnects through mongoose", async function () {
    await disconnectDatabase();
    expect(disconnectCalls).to.equal(1);
  });
});
