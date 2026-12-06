// import and instantiate express
import 'dotenv/config';
import express from 'express'; // ES module import style
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import cookieParser from 'cookie-parser';
import User from './models/users.js';
const app = express(); // instantiate an Express object

import initialSearchHotels from './mockData/hotelList.js';
import stayedHotels from './mockData/stayedHotels.js';
import hotelList from './mockData/hotelList.js';
import { getGoogleHotel, googleHotelPrefix, hotelSearchLimit, searchGoogleHotels } from './src/googlePlaces.js';

import { body } from 'express-validator';
import SavedHotel from './models/savedHotels.js';
import Bookings from './models/currentBookings.js';
import { validate } from './middleware/validate.js';
import { sendEmail } from './src/mailer.js';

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
  try {
    const user = req.body || {};

    const username = (user.username || '').trim().toLowerCase();
    const email = (user.email || '').trim().toLowerCase();

    if (!username || !email || !user.password) {
      return res
        .status(400)
        .json({ error: 'Username, email and password are required' });
    }

    const emailExists = await User.findOne({ email });
    if (emailExists) {
      return res
        .status(400)
        .json({ error: 'An account with that email already exists' });
    }

    const usernameExists = await User.findOne({ username });
    if (usernameExists) {
      return res.status(400).json({ error: 'That username is already taken' });
    }

    const newUser = await User.create({
      username,
      email,
      passwordHash: await bcrypt.hash(user.password, 10),
    });

    return res.status(201).json({
      message: 'Sign up successful',
      user: newUser.toClient(),
    });
  } catch (err) {
    // two sign ups at the same moment can both pass the checks above;
    // the unique index then rejects the second one
    if (err.code === 11000) {
      return res
        .status(400)
        .json({ error: 'That email or username is already taken' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Sign up failed' });
  }
});
// =====Sign Up Sign In End=====

// ===== USER AUTHENTICATION =====
// Login API
app.post('/api/auth/login', async (req, res) => {
  try {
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
      { expiresIn: '1d' },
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
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Login failed' });
  }
});

// Check authentication status
app.get('/api/auth/me', authenticateUser, async (req, res) => {
  try {
    const user = await User.findOne({ username: req.user.username });
    if (!user) {
      return res.status(401).json({
        error: 'Not authenticated',
      });
    }

    return res.json({
      authenticated: true,
      user: { ...user.toClient(), displayName: user.displayName },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Could not load user' });
  }
});

// Logout API
app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('token');
  return res.json({ message: 'Logged out successfully' });
});

// ===== USER AUTHENTICATION END =====

// ===== SAVED HOTELS =====
app.get('/api/saved', authenticateUser, async (req, res) => {
  //get all hotels for a user
  try {
    const saved = await SavedHotel.find({ username: req.user.username }).exec();
    return res.json(saved.map((h) => h.toClient()));
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'could not load the saved hotels' });
  }
});

app.post(//add a hotel
  '/api/saved',
  authenticateUser,
  body('id').notEmpty().withMessage('hotel must have an id and name'),
  body('name').isString().trim().notEmpty().withMessage('hotel must have an id and name'),
  body(['location', 'date', 'description', 'imageSrc']).optional().isString(),
  validate,
  async (req, res) => {
    try {
      const username = req.user.username;
      const hotelId = String(req.body.id);

      const alreadySaved = await SavedHotel.findOne({ username, hotelId }).exec();
      if (alreadySaved) {
        return res.json(alreadySaved.toClient());
      }

      const newHotel = await new SavedHotel({
        username,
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

app.post(//update one of the hotels
  '/api/saved/:id',
  authenticateUser,
  body('description').isString().withMessage('description must be string type'),
  validate,
  async (req, res) => {
    try {
      const hotel = await SavedHotel.findOne({
        username: req.user.username,
        hotelId: req.params.id,
      }).exec();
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

app.delete('/api/saved/:id', authenticateUser, async (req, res) => {
  //remove a saved hotel
  try {
    const hotel = await SavedHotel.findOne({
      username: req.user.username,
      hotelId: req.params.id,
    }).exec();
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
app.patch(
  '/api/profile',
  authenticateUser,
  body('displayName')
    .isString()
    .withMessage('Display name must be text')
    .bail()
    .trim()
    .custom((value) => value.length > 0 && value.length <= 80)
    .withMessage('Display name must be between 1 and 80 characters'),
  validate,
  async (req, res) => {
    const user = await User.findOneAndUpdate(
      { username: req.user.username },
      { $set: { displayName: req.body.displayName } },
      { returnDocument: 'after', runValidators: true },
    );
    if (!user) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    return res.json({ displayName: user.displayName });
  },
);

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
app.get('/api/bookings', authenticateUser, async (req, res) => {//get all bookings
  try {
    const bookings = await Bookings.find({ username: req.user.username }).exec();
    return res.json(bookings.map((b) => b.toClient()));
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'bookings did not load' });
  }
});

app.post( //book a hotel to the bookings
  '/api/bookings',
  authenticateUser,
  body('id').notEmpty().withMessage('booking must have an id and name'),
  body('name').isString().trim().notEmpty().withMessage('booking must have an id and name'),
  body(['location', 'description', 'imageSrc']).optional().isString(),
  validate,
  async (req, res) => {
    try {
      const username = req.user.username;
      const hotelId = String(req.body.id);

      const alreadyBooked = await Bookings.findOne({ username, hotelId }).exec();
      if (alreadyBooked) {
        return res.json(alreadyBooked.toClient());
      }

      const newBooking = await new Bookings({
        username,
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

app.post(//update a bookings notes, date, time
  '/api/bookings/:id',
  authenticateUser,
  body(['description', 'checkIn', 'checkOut'])
    .isString()
    .withMessage('description, checkIn, and checkOut must be string type'),
  body(['checkInTime', 'checkOutTime']).optional().isString(),
  validate,
  async (req, res) => {
    try {
      const booking = await Bookings.findOne({
        username: req.user.username,
        hotelId: req.params.id,
      }).exec();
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

app.delete('/api/bookings/:id', authenticateUser, async (req, res) => {
  //remove a booking
  try {
    const booking = await Bookings.findOne({
      username: req.user.username,
      hotelId: req.params.id,
    }).exec();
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

const comparisonLimit = 5;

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

async function findHotel(id) {
  const hotel = hotelList.find((item) => item.id === id);
  if (hotel) {
    return hotel;
  }

  const apiKey = process.env.GOOGLE_PLACES_API_KEY?.trim();
  const placeId = id.slice(googleHotelPrefix.length);
  if (!apiKey || !id.startsWith(googleHotelPrefix) || !/^[\w-]+$/.test(placeId)) {
    return null;
  }

  try {
    return await getGoogleHotel(apiKey, placeId);
  } catch (error) {
    if (error.status === 404) {
      return null;
    }
    throw error;
  }
}

app.get('/api/hotels/comparison', authenticateUser, async (req, res) => {
  const user = await User.findOne({ username: req.user.username }).select('comparisonHotelIds');
  if (!user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  return res.set('Cache-Control', 'no-store')
    .json({ hotelIds: user.comparisonHotelIds, limit: comparisonLimit });
});

app.put(
  '/api/hotels/comparison',
  authenticateUser,
  body('hotelIds').isArray({ max: comparisonLimit })
    .withMessage(`Choose up to ${comparisonLimit} hotels`),
  body('hotelIds.*').isString().bail().trim().notEmpty()
    .withMessage('Each hotel must have a valid ID'),
  validate,
  async (req, res) => {
    const { hotelIds } = req.body;
    if (new Set(hotelIds).size !== hotelIds.length) {
      return res.status(400).json({ error: 'Choose each hotel only once' });
    }

    let hotels;
    try {
      hotels = await Promise.all(hotelIds.map(findHotel));
    } catch (error) {
      return sendGooglePlacesError(res, error);
    }
    if (hotels.some((hotel) => !hotel)) {
      return res.status(400).json({ error: 'One or more hotels could not be found' });
    }

    const result = await User.updateOne(
      { username: req.user.username },
      { $set: { comparisonHotelIds: hotelIds } },
    );
    if (!result.matchedCount) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    return res.set('Cache-Control', 'no-store').json({ hotelIds, limit: comparisonLimit });
  },
);

app.get('/api/hotels/:id', async (req, res) => {
  try {
    const hotel = await findHotel(req.params.id);
    if (!hotel) {
      return res.status(404).json({ error: 'Hotel not found' });
    }
    if (hotel.source === 'google') {
      res.set('Cache-Control', 'no-store');
    }
    return res.json({ hotel });
  } catch (error) {
    return sendGooglePlacesError(res, error);
  }
});

// ===== Forgot / Reset Password =====
const RESET_TOKEN_EXPIRATION = 15 * 60 * 1000;

app.post('/api/auth/forgot-password', async (req, res) => {
  try {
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

    
    const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';
    const resetLink = `${FRONTEND_URL}/reset-password?token=${token}`;

    try {
      await sendEmail(
        user.email,
        'Hotel Planner Password Reset',
        `<p>Hi ${user.username},</p>
         <p>You requested a password reset. Click the link below to reset your password:</p>
         <a href="${resetLink}">${resetLink}</a>
         <p>This link will expire in 15 minutes.</p>`,
      );
    } catch (error) {
      console.error('Error sending email:', error);
    }

    if (process.env.NODE_ENV !== 'production') {
      console.log(`Password reset link for ${user.email}: ${resetLink}`);
      return res.json({
        ...genericResponse,
        devToken: token,
        devResetLink: resetLink,
      });
    }

    return res.json(genericResponse);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Could not start password reset' });
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  try {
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
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'An error occurred while resetting the password' });
  }
});

// ===== Forgot / Reset Password END =====

// fallback for any error a route didn't catch
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

// export the express app we created to make it available to other modules
export default app;
