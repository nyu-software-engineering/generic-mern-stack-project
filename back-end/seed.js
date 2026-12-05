//DELTE THIS FILE LATER THIS IS ONLY TO LOAD THE MOCK DATA
// node seed.js
import 'dotenv/config';
import mongoose from 'mongoose';
import { connectToDb } from './db.js';
import bcrypt from 'bcrypt';
import initialUsers from './mockData/users.js';
import SavedHotel from './models/savedHotels.js';
import Bookings from './models/currentBookings.js';
import initialSavedHotels from './mockData/savedHotels.js';
import initialBookings from './mockData/currentBooking.js';
import User from './models/users.js';

await connectToDb();

for (const h of initialSavedHotels) {
  await SavedHotel.updateOne(
    { username: 'testuser', hotelId: h.id },
    {
      $setOnInsert: {
        username: 'testuser',
        hotelId: h.id,
        name: h.name,
        location: h.location || '',
        date: h.date || '',
        description: h.description || '',
        imageSrc: h.imageSrc || '',
      },
    },
    { upsert: true },
  ).exec();
}

for (const b of initialBookings) {
  await Bookings.updateOne(
    { username: 'testuser', hotelId: b.id },
    {
      $setOnInsert: {
        username: 'testuser',
        hotelId: b.id,
        name: b.name,
        location: b.location || '',
        checkIn: b.checkIn || '',
        checkOut: b.checkOut || '',
        checkInTime: b.checkInTime || '',
        checkOutTime: b.checkOutTime || '',
        description: b.description || '',
        imageSrc: b.imageSrc || '',
      },
    },
    { upsert: true },
  ).exec();
}

for (const u of initialUsers) {
  await User.updateOne(
    {email: u.email},
    {
      $setOnInsert: {
        username: u.username,
        email: u.email,
        passwordHash: await bcrypt.hash(u.password, 10),
      },
    },
    { upsert: true },
  ).exec();
}
await mongoose.disconnect();