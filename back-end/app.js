// import and instantiate express
import express from 'express'; // ES module import style
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import cookieParser from 'cookie-parser';
import User from './models/users.js';
const app = express(); // instantiate an Express object

import initialSearchHotels from './mockData/hotelList.js';
import initialSavedHotels from './mockData/savedHotels.js';
import stayedHotels from './mockData/stayedHotels.js';
import initialBookings from './mockData/currentBooking.js';
import hotelList from './mockData/hotelList.js';

// use express's builtin body-parser middleware to parse any data included in a request
app.use(express.json()); // decode JSON-formatted incoming POST data
app.use(express.urlencoded({ extended: true })); // decode url-encoded incoming POST data
app.use(cookieParser()); // parse cookies from incoming requests
// make 'public' directory publicly readable with static content
app.use('/static', express.static('public'));

//NOTE: Above code is taken from SWE sample/example code from https://github.com/nyu-software-engineering/express-js-starter-app/blob/master/app.js

// Authentication middleware to check for JWT token in cookies
const authenticateUser = (req, res, next) => {
  const token = req.cookies.token;
  if (!token) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch (error) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
};

// =====Sign Up and Sign In ======

app.post('/api/auth/signup', async (req, res) => {
  const user = req.body || {};

  if (!user.email || !user.password || !user.username) {
    const body = { error: 'Email, username, and password are required' };
    res.status(400);
    res.json(body);
    return;
  }

  const username = user.username.trim().toLowerCase();
  const email = user.email.trim().toLowerCase();

  const emailExists = await User.findOne({ email });
  if (emailExists) {
    const body = { error: 'An account with that email already exists' };
    res.status(400);
    res.json(body);
    return;
  }

  const usernameExists = await User.findOne({ username });
  if (usernameExists) {
    return res.status(400).json({ error: 'That username is already taken' });
  }

  const newUser = {
    username,
    email,
    passwordHash: await bcrypt.hash(user.password, 10),
  };
  await User.create(newUser);
  const body = {
    message: 'Sign up successful',
    user: { email: newUser.email, username: newUser.username },
  };
  res.status(201);
  res.json(body);
});
// =====Sign Up Sign In End=====

// ===== USER AUTHENTICATION =====

// Login API
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({
      error: 'Email and password are required',
    });
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({
      error: 'Invalid email or password',
    });
  }

  const token = jwt.sign(
    { username: user.username, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: '1d' }
  );

  res.cookie('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 24 * 60 * 60 * 1000, // 1 day
  });

  return res.json({
    message: 'Login successful',
    user: { username: user.username, email: user.email },
  });
});

// Check authentication status
app.get('/api/auth/me', authenticateUser, async (req, res) => {
  const user = await User.findOne({ username: req.user.username });
  if (!user) {
    return res.status(401).json({
      error: 'Not authenticated',
    });
  }

  return res.json({
    authenticated: true,
    user: user.toClient()
  });
});

// Logout API
app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('token');
  return res.json({ message: 'Logged out successfully' });
});

// ===== USER AUTHENTICATION END =====

// ===== SAVED HOTELS =====

// this is mock data, it is stored in the mock data folder
let savedHotels = initialSavedHotels.map((hotel) => ({ ...hotel })); //CURRENTLY CAN NOT CHANGE THE MOCK DATA ARRAY. WILL
//DIRECTLY CHANGE DATABASE DATA WHEN GETTING A DATABASE
//(this array will act as a temporary db,
//but gets reset between backend server restarts)
app.get('/api/saved', (req, res) => {
  //get all saved hotels
  res.json(savedHotels);
});

app.post('/api/saved', (req, res) => {
  //update hotels in saved list
  const hotel = req.body || {};
  if (!hotel.id || !hotel.name) {
    const body = { error: 'hotel must have an id and name' };
    res.status(400);
    res.json(body);
    return;
  }

  const alreadySaved = savedHotels.find((h) => h.id === String(hotel.id));
  if (alreadySaved) {
    res.json(alreadySaved);
    return;
  }

  const newHotel = {
    id: String(hotel.id),
    name: hotel.name || '',
    location: hotel.location || '',
    date: hotel.date || '',
    description: hotel.description || '',
    imageSrc: hotel.imageSrc || '', //should change this later to match an image source for google places
  };
  savedHotels.push(newHotel);
  res.status(200);
  res.json(newHotel);
});

app.post('/api/saved/:id', (req, res) => {
  //update specific hotel details
  const hotel = savedHotels.find((h) => h.id === req.params.id);
  if (!hotel) {
    const body = { error: 'Saved hotel not found' };
    res.status(404);
    res.json(body);
    return;
  }

  const { description } = req.body || {};
  if (typeof description !== 'string') {
    const body = { error: 'description must be string type' };
    res.status(400);
    res.json(body);
    return;
  }

  hotel.description = description;
  res.json(hotel);
});

app.delete('/api/saved/:id', (req, res) => {
  const hotel = savedHotels.find((h) => h.id === req.params.id);
  if (!hotel) {
    const body = { error: 'Saved hotel not found' };
    res.status(404);
    res.json(body);
    return;
  }

  savedHotels = savedHotels.filter((h) => h.id !== req.params.id);
  const body = { message: 'Deleted', id: req.params.id };
  res.json(body);
});
// ===== SAVED HOTELS END =====

// ===== PROFILE =====
app.get('/api/profile/stays', authenticateUser, (req, res) => {
  const userStays = stayedHotels
    .filter((stay) => stay.user === req.user.username)
    .map((stay) => {
      const hotel = initialSearchHotels.find((h) => h.id === stay.hotelId);
      return {
        id: stay.id,
        user: stay.user,
        hotelId: stay.hotelId,
        hotel: hotel ? hotel.name : 'Unknown hotel',
        city: hotel ? hotel.location : '',
        date: stay.date,
      };
    });
  return res.json(userStays);
});
// ===== PROFILE END =====

// ===== CURRENT BOOKINGS START =====
let bookings = initialBookings.map((booking) => ({ ...booking })); //CURRENTLY CAN NOT CHANGE THE MOCK DATA ARRAY. WILL
//DIRECTLY CHANGE DATABASE DATA WHEN GETTING A DATABASE
//(this array will act as a temporary db,
//but gets reset between backend server restarts)

app.get('/api/bookings', (req, res) => {
  res.json(bookings);
});

app.post('/api/bookings', (req, res) => {
  //add to current booking
  const hotel = req.body || {};
  if (!hotel.id || !hotel.name) {
    const body = { error: 'booking must have an id and name' };
    res.status(400);
    res.json(body);
    return;
  }

  const alreadyBooked = bookings.find((b) => b.id === String(hotel.id));
  if (alreadyBooked) {
    res.json(alreadyBooked);
    return;
  }

  const newBooking = {
    id: String(hotel.id),
    name: hotel.name || '',
    location: hotel.location || '',
    checkIn: hotel.checkIn || '',
    checkOut: hotel.checkOut || '',
    checkInTime: hotel.checkInTime || '',
    checkOutTime: hotel.checkOutTime || '',
    description: hotel.description || '',
    imageSrc: hotel.imageSrc || '', //should change this later to match an image source for google places
  };
  bookings.push(newBooking);
  res.status(200);
  res.json(newBooking);
});

app.post('/api/bookings/:id', async (req, res) => {
  //update a booking's notes and dates
  const booking = bookings.find((b) => b.id === req.params.id);
  if (!booking) {
    const body = { error: 'Booking not found' };
    res.status(404);
    res.json(body);
    return;
  }

  const { description, checkIn, checkOut, checkInTime, checkOutTime } =
    req.body || {};
  if (
    typeof description !== 'string' ||
    typeof checkIn !== 'string' ||
    typeof checkOut !== 'string'
  ) {
    const body = {
      error: 'description, checkIn, and checkOut must be string type',
    };
    res.status(400);
    res.json(body);
    return;
  }

  booking.description = description;
  booking.checkIn = checkIn;
  booking.checkOut = checkOut;
  booking.checkInTime = checkInTime;
  booking.checkOutTime = checkOutTime;
  res.json(booking);
});

app.delete('/api/bookings/:id', (req, res) => {
  //remove a booking
  const booking = bookings.find((b) => b.id === req.params.id);
  if (!booking) {
    const body = { error: 'Booking not found' };
    res.status(404);
    res.json(body);
    return;
  }

  bookings = bookings.filter((b) => b.id !== req.params.id);
  const body = { message: 'Deleted', id: req.params.id };
  res.json(body);
});
// ===== CURRENT BOOKINGS END =====

//this function is for the search feature
app.get('/api/hotels/search', (req, res) => {
  const q = req.query.q;

  if (typeof q !== 'string' || !q.trim()) {
    return res.status(400).json({ error: 'Enter a hotel name or location' });
  }

  const keyword = q.trim().toLowerCase();
  const hotels = hotelList.filter(
    (hotel) =>
      hotel.name.toLowerCase().includes(keyword) ||
      hotel.location.toLowerCase().includes(keyword),
  );

  return res.json({ hotels });
});

app.get('/api/hotels/:id', (req, res) => {
  const hotel = hotelList.find((item) => item.id === req.params.id);

  if (!hotel) {
    return res.status(404).json({ error: 'Hotel not found' });
  }

  return res.json({ hotel });
});

// ===== Forgot / Reset Password =====
const RESET_TOKEN_EXPIRATION = 15 * 60 * 1000;

app.post('/api/auth/forgot-password', async (req, res) => {
  const { email } = req.body || {};

  if (!email) {
    return res.status(400).json({ error: 'Email is required' });
  }

  const genericResponse = {
    message: 'If an account exists for that email, a reset link has been sent.',
  };

  const user = await User.findOne({ email: email.trim().toLowerCase() });
  if (!user) {
    return res.json(genericResponse);
  }

  const token = crypto.randomBytes(20).toString('hex');
  user.resetToken = token;
  user.resetTokenExpires = new Date(Date.now() + RESET_TOKEN_EXPIRATION);
  await user.save();

  // TODO: email this link once we have an email service
  const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
  const resetLink = `${FRONTEND_URL}/reset-password?token=${token}`;

  if (process.env.NODE_ENV !== 'production') {
    console.log(`Password reset link for ${user.email}: ${resetLink}`);
    return res.json({
      ...genericResponse,
      devToken: token,
      devResetLink: resetLink,
    });
  }

  return res.json(genericResponse);
});

app.post('/api/auth/reset-password', async (req, res) => {
  const { token, newPassword } = req.body || {};

  if (!token || !newPassword) {
    return res
      .status(400)
      .json({ error: 'Token and new password are required' });
  }

  const user = await User.findOne({ resetToken: token, resetTokenExpires: { $gt: new Date() } });
  if (!user) {
    return res.status(400).json({ error: 'Invalid or expired token' });
  }

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.resetToken = undefined;
  user.resetTokenExpires = undefined;
  await user.save();

  return res.json({ message: 'Password has been reset successfully' });
});

// ===== Forgot / Reset Password END =====

// export the express app we created to make it available to other modules
export default app;
