// import and instantiate express
import 'dotenv/config';
import express from 'express'; // ES module import style
import session from 'express-session';
import crypto from 'crypto';
const app = express(); // instantiate an Express object

import initialSearchHotels from './mockData/hotelList.js';
import stayedHotels from './mockData/stayedHotels.js';
import hotelList from './mockData/hotelList.js';
import initialUsers from './mockData/users.js';
import { getGoogleHotel, googleHotelPrefix, hotelSearchLimit, searchGoogleHotels } from './src/googlePlaces.js';

import { body } from 'express-validator';
import SavedHotel from './models/savedHotels.js';
import Bookings from './models/currentBookings.js';
import { validate } from './middleware/validate.js';

// use express's builtin body-parser middleware to parse any data included in a request
app.use(express.json()); // decode JSON-formatted incoming POST data
app.use(express.urlencoded({ extended: true })); // decode url-encoded incoming POST data

// make 'public' directory publicly readable with static content
app.use('/static', express.static('public'));

//NOTE: Above code is taken from SWE sample/example code from https://github.com/nyu-software-engineering/express-js-starter-app/blob/master/app.js

// =====Sign Up and Sign In ======
let users = initialUsers.map((user) => ({ ...user })); //temporary Data base

app.post('/api/auth/signup', (req, res) => {
  const user = req.body || {};
  const username = (user.username || '').trim().toLowerCase();
  if (!username || !user.email || !user.password) {
    const body = { error: 'Username, email and password are required' };
    res.status(400);
    res.json(body);
    return;
  }

  const alreadyExists = users.find((u) => u.email === user.email);
  if (alreadyExists) {
    const body = { error: 'An account with that email already exists' };
    res.status(400);
    res.json(body);
    return;
  }

  if (users.find((u) => u.username === username)) {
    return res.status(400).json({ error: 'That username is already taken' });
  }

  const newUser = {
    username: username,
    email: user.email,
    password: user.password,
  };
  users.push(newUser);
  const body = {
    message: 'Sign up successful',
    user: { email: newUser.email, username: newUser.username },
  };
  res.status(201);
  res.json(body);
});
// =====Sign Up Sign In End=====

// ===== USER AUTHENTICATION =====
// Session configuration
app.use(
  session({
    secret:
      process.env.SESSION_SECRET || 'hotel-planner-local-development-only',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    },
  }),
);

// Mock user for development and testing only
//let users = initialUsers.map((user) => ({ ...user })); //temporary Data base

// Login API
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({
      error: 'Email and password are required',
    });
  }

  const user = users.find((u) => u.email === email);
  if (!user || user.password !== password) {
    return res.status(401).json({
      error: 'Invalid email or password',
    });
  }

  req.session.regenerate((err) => {
    if (err) {
      return res.status(500).json({
        error: 'Unable to create login session',
      });
    }

    req.session.username = user.username;

    return res.json({
      message: 'Login successful',
      user: {
        username: user.username,
        email: user.email,
      },
    });
  });
});

// Check authentication status
app.get('/api/auth/me', (req, res) => {
  if (!req.session.username) {
    return res.status(401).json({
      error: 'Not authenticated',
    });
  }

  return res.json({
    authenticated: true,
    user: {
      username: req.session.username,
      email: users.find((u) => u.username === req.session.username)?.email,
    },
  });
});

// Logout API
app.post('/api/auth/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({
        error: 'Logout failed',
      });
    }

    res.clearCookie('connect.sid');
    return res.json({
      message: 'Logged out successfully',
    });
  });
});

// ===== USER AUTHENTICATION END =====

// ===== SAVED HOTELS =====
app.get('/api/saved', async (req, res) => {
  //get all saved hotels
  try {
    const saved = await SavedHotel.find({}).exec();
    return res.json(saved.map((h) => h.toClient()));
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'could not load the saved hotels' });
  }
});

app.post(//add a hotel to the saved list
  '/api/saved',
  body('id').notEmpty().withMessage('hotel must have an id and name'),
  body('name').isString().trim().notEmpty().withMessage('hotel must have an id and name'),
  body(['location', 'date', 'description', 'imageSrc']).optional().isString(),
  validate,
  async (req, res) => {
    try {
      const hotelId = String(req.body.id);

      const alreadySaved = await SavedHotel.findOne({ hotelId }).exec();
      if (alreadySaved) {
        return res.json(alreadySaved.toClient());
      }

      const newHotel = await new SavedHotel({
        hotelId,
        name: req.body.name,
        location: req.body.location || '',
        date: req.body.date || '',
        description: req.body.description || '',
        imageSrc: req.body.imageSrc || '',
      }).save();

      return res.status(200).json(newHotel.toClient());
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'did not save hotel' });
    }
  },
);

app.post(//update hotel's description
  '/api/saved/:id',
  body('description').isString().withMessage('description must be string type'),
  validate,
  async (req, res) => {
    try {
      const hotel = await SavedHotel.findOne({ hotelId: req.params.id }).exec();
      if (!hotel) {
        return res.status(404).json({ error: 'did not find saved hotel' });
      }

      hotel.description = req.body.description;
      await hotel.save();
      return res.json(hotel.toClient());
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'did not update saved hotel' });
    }
  },
);

app.delete('/api/saved/:id', async (req, res) => {
  //remove a saved hotel
  try {
    const hotel = await SavedHotel.findOne({ hotelId: req.params.id }).exec();
    if (!hotel) {
      return res.status(404).json({ error: 'hotel not found' });
    }

    await SavedHotel.deleteOne({ _id: hotel._id }).exec();
    return res.json({ message: 'Deleted', id: req.params.id });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'did not delete the saved hotel' });
  }
});
// ===== SAVED HOTELS END =====

// ===== PROFILE =====
app.get('/api/profile/stays', (req, res) => {
  if (!req.session.username) {
    return res.status(401).json({
      error: 'Not authenticated',
    });
  }

  const userStays = stayedHotels
    .filter((stay) => stay.user === req.session.username)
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

app.get('/api/bookings', async (req, res) => {//get all bookings
  try {
    const bookings = await Bookings.find({}).exec();
    return res.json(bookings.map((b) => b.toClient()));
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'bookings did not load' });
  }
});

app.post( //add a hotel to the bookings
  '/api/bookings',
  body('id').notEmpty().withMessage('booking must have an id and name'),
  body('name').isString().trim().notEmpty().withMessage('booking must have an id and name'),
  body(['location', 'description', 'imageSrc']).optional().isString(),
  validate,
  async (req, res) => {
    try {
      const hotelId = String(req.body.id);

      const alreadyBooked = await Bookings.findOne({ hotelId }).exec();
      if (alreadyBooked) {
        return res.json(alreadyBooked.toClient());
      }

      const newBooking = await new Bookings({
        hotelId,
        name: req.body.name,
        location: req.body.location || '',
        checkIn: req.body.checkIn || '',
        checkOut: req.body.checkOut || '',
        checkInTime: req.body.checkInTime || '',
        checkOutTime: req.body.checkOutTime || '',
        description: req.body.description || '',
        imageSrc: req.body.imageSrc || '',
      }).save();

      return res.status(200).json(newBooking.toClient());
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'did not book hotel' });
    }
  },
);

app.post(//update a booking's notes, dates and times
    '/api/bookings/:id',
    body(['description', 'checkIn', 'checkOut'])
      .isString()
      .withMessage('description, checkIn, and checkOut must be string type'),
    body(['checkInTime', 'checkOutTime']).optional().isString(),
    validate,
  async (req, res) => {
    try {
      const booking = await Bookings.findOne({ hotelId: req.params.id }).exec();
      if (!booking) {
        return res.status(404).json({ error: 'did not find booking' });
      }

      const { description, checkIn, checkOut, checkInTime = '', checkOutTime = '' } = req.body;
      booking.description = description;
      booking.checkIn = checkIn;
      booking.checkOut = checkOut;
      booking.checkInTime = checkInTime;
      booking.checkOutTime = checkOutTime;
      await booking.save();

      return res.json(booking.toClient());
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'update error' });
    }
  },
);


app.delete('/api/bookings/:id', async (req, res) => {
  //remove a booking
  try {
    const booking = await Bookings.findOne({ hotelId: req.params.id }).exec();
    if (!booking) {
      return res.status(404).json({ error: 'did not find booking' });
    }

    await Bookings.deleteOne({ _id: booking._id }).exec();
    return res.json({ message: 'deleted', id: req.params.id });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'delete error' });
  }
});
// ===== CURRENT BOOKINGS END =====

function sendGooglePlacesError(res, error) {
  if (error.status === 429) {
    return res.status(429).json({ error: 'Google Places request limit reached. Try again later.' });
  }
  return res.status(502).json({ error: 'Could not load Google Places data. Try again later.' });
}

app.get('/api/hotels/search', async (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  if (!query) {
    return res.status(400).json({ error: 'Enter a hotel name or location' });
  }

  const apiKey = process.env.GOOGLE_PLACES_API_KEY?.trim();
  if (apiKey) {
    res.set('Cache-Control', 'no-store');
    try {
      const hotels = await searchGoogleHotels(apiKey, query);
      return res.json({ hotels });
    } catch (error) {
      return sendGooglePlacesError(res, error);
    }
  }

  const keyword = query.toLowerCase();
  const hotels = hotelList.filter(
    (hotel) =>
      hotel.name.toLowerCase().includes(keyword) ||
      hotel.location.toLowerCase().includes(keyword),
  );

  return res.json({ hotels: hotels.slice(0, hotelSearchLimit) });
});

app.get('/api/hotels/:id', async (req, res) => {
  const { id } = req.params;
  const hotel = hotelList.find((item) => item.id === id);
  if (hotel) {
    return res.json({ hotel });
  }

  const apiKey = process.env.GOOGLE_PLACES_API_KEY?.trim();
  const placeId = id.slice(googleHotelPrefix.length);
  if (!apiKey || !id.startsWith(googleHotelPrefix) || !/^[\w-]+$/.test(placeId)) {
    return res.status(404).json({ error: 'Hotel not found' });
  }

  res.set('Cache-Control', 'no-store');
  try {
    return res.json({ hotel: await getGoogleHotel(apiKey, placeId) });
  } catch (error) {
    if (error.status === 404) {
      return res.status(404).json({ error: 'Hotel not found' });
    }
    return sendGooglePlacesError(res, error);
  }
});

// ===== Forgot / Reset Password =====
let resetTokens = [];
const RESET_TOKEN_EXPIRATION = 15 * 60 * 1000;

app.post('/api/auth/forgot-password', (req, res) => {
  const { email } = req.body || {};

  if (!email) {
    return res.status(400).json({ error: 'Email is required' });
  }

  const genericResponse = {
    message: 'If an account exists for that email, a reset link has been sent.',
  };

  const user = users.find((u) => u.email === email);
  if (!user) {
    return res.json(genericResponse);
  }

  resetTokens = resetTokens.filter((t) => t.email !== user.email);
  const token = crypto.randomBytes(20).toString('hex');
  resetTokens.push({
    email: user.email,
    token,
    expiresAt: Date.now() + RESET_TOKEN_EXPIRATION,
  });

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

app.post('/api/auth/reset-password', (req, res) => {
  const { token, newPassword } = req.body || {};

  if (!token || !newPassword) {
    return res
      .status(400)
      .json({ error: 'Token and new password are required' });
  }

  const record = resetTokens.find((t) => t.token === token);
  if (!record || record.expiresAt < Date.now()) {
    return res.status(400).json({ error: 'Invalid or expired token' });
  }

  const user = users.find((u) => u.email === record.email);
  if (!user) {
    return res.status(400).json({ error: 'Invalid or expired token' });
  }

  user.password = newPassword;
  resetTokens = resetTokens.filter((t) => t.token !== token);

  return res.json({ message: 'Password has been reset successfully' });
});

// ===== Forgot / Reset Password END =====

// export the express app we created to make it available to other modules
export default app;
