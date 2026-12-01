import mongoose from 'mongoose';

const connectToDb = async (uri = process.env.MONGODB_URI) => {
  if (!uri) {
    throw new Error('No Connection to MongoDB');
  }
  await mongoose.connect(uri);
  console.log(`Connected to MongoDB database: ${mongoose.connection.name}`);
};

export {connectToDb};