// import and instantiate express
import 'dotenv/config';
import express from 'express'; // ES module import style
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import cookieParser from 'cookie-parser';
import User from './models/users.js';
const app = express(); // instantiate an Express object

import initialSearchHotels from './mockData/hotelList.js';
import StayedHotel from './models/stayedHotels.js';
import hotelList from './mockData/hotelList.js';
import {
  getGoogleHotel,
  googleHotelPrefix,
  hotelSearchLimit,
  searchGoogleHotels,
} from './src/googlePlaces.js';

import { body, param } from 'express-validator';
import SavedHotel from './models/savedHotels.js';
import Bookings from './models/currentBookings.js';
import { validate } from './middleware/validate.js';
import { sendEmail } from './src/mailer.js';

// use express's builtin body-parser middleware to parse any data included in a request
app.use(express.json({ limit: '5mb' })); // decode JSON-formatted incoming POST data
app.use(express.urlencoded({ extended: true })); // decode url-encoded incoming POST data
app.use(cookieParser()); // parse cookies from incoming requests
// make 'public' directory publicly readable with static content
app.use('/static', express.static('public'));

//NOTE: Above code is taken from SWE sample/example code from https://github.com/nyu-software-engineering/express-js-starter-app/blob/master/app.js

// Authentication middleware to check for JWT token in cookies

const authenticateUser = async (req, res, next) => {
  const token = req.cookies.token;

  if (!token) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!decoded.userId) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    const user = await User.findById(decoded.userId);

    if (!user || (user.tokenVersion ?? 0) !== decoded.tokenVersion) {
      return res.status(401).json({ error: 'Not authenticated' });
    }

    req.user = {
      userId: user._id.toString(),
      username: user.username,
      email: user.email,
    };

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

    if (typeof user.password !== 'string' || user.password.length < 8) {
      return res
        .status(400)
        .json({ error: 'Password must be at least 8 characters' });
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
      {
        userId: user._id.toString(),
        username: user.username,
        email: user.email,
        tokenVersion: user.tokenVersion ?? 0,
      },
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
      user: user.toClient(),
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

app.post(
  //add a hotel
  '/api/saved',
  authenticateUser,
  body('id').notEmpty().withMessage('hotel must have an id and name'),
  body('name')
    .isString()
    .trim()
    .notEmpty()
    .withMessage('hotel must have an id and name'),
  body(['location', 'date', 'description']).optional().isString(),
  validate,
  async (req, res) => {
    try {
      const username = req.user.username;
      const hotelId = String(req.body.id);

      const alreadySaved = await SavedHotel.findOne({
        username,
        hotelId,
      }).exec();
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
        imageSrc: [],
      }).save();

      return res.status(200).json(newHotel.toClient());
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'did not save hotel' });
    }
  },
);

app.post(
  //update one of the hotels
  '/api/saved/:id',
  authenticateUser,
  body('description').isString().withMessage('description must be string type'),
  body('imageSrc')
    .optional()
    .isArray({ max: 5 })
    .withMessage('a hotel can have at most 5 images'),
  body('imageSrc.*')
    .isString()
    .matches(/^data:image\/(jpeg|png|webp);base64,/)
    .withMessage('images must be jpeg, png or webp'),
  body('visited').optional().isBoolean().withMessage('visited must be bool val'),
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
      if (req.body.imageSrc) {
        hotel.imageSrc = req.body.imageSrc;
      }
      if (req.body.visited !== undefined) {
        hotel.visited = req.body.visited;
      }
      await hotel.save();
      return res.json(hotel.toClient());
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'did not update saved hotel' });
    }
  },
);

app.post(
  '/api/saved/:id/images',
  authenticateUser,
  body('images').isArray({ min: 1, max: 5 }).withMessage('send 1 to 5 images'),
  body('images.*')
    .isString()
    .matches(/^data:image\/(jpeg|png|webp);base64,/)
    .withMessage('images must be jpeg, png or webp'),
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
      if (hotel.imageSrc.length + req.body.images.length > 5) {
        return res
          .status(400)
          .json({ error: 'a hotel can have at most 5 images' });
      }

      hotel.imageSrc.push(...req.body.images);
      await hotel.save();
      return res.json(hotel.toClient());
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'did not save images' });
    }
  },
);

app.delete(
  '/api/saved/:id/images/:index',
  authenticateUser,
  param('index').isInt({ min: 0 }).withMessage('index must be a whole number'),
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

      const index = Number(req.params.index);
      if (index >= hotel.imageSrc.length) {
        return res.status(404).json({ error: 'image not found' });
      }

      hotel.imageSrc.splice(index, 1);
      await hotel.save();
      return res.json(hotel.toClient());
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'did not remove image' });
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

// moves booking to stayed hotels and deletes it from bookings
async function moveCompletedBookingToStayed(username) {
  const today = new Date().toISOString().slice(0, 10);

  const completedBookings = await Bookings.find({
    username,
    checkOut: { $regex: /^\d{4}-\d{2}-\d{2}$/, $lt: today },
  }).exec();

  for (const booking of completedBookings) {
    await StayedHotel.updateOne(
      { bookingId: booking._id },
      {
        $setOnInsert: {
          bookingId: booking._id,
          username,
          hotelId: booking.hotelId,
          name: booking.name,
          location: booking.location,
          date: booking.checkOut,
          description: booking.description || '',
          checkIn: booking.checkIn || '',
          checkOut: booking.checkOut || '',
        },
      },
      { upsert: true },
    ).exec();
  }
  await Bookings.deleteMany({
    _id: { $in: completedBookings.map((b) => b._id) },
  }).exec();
}

// ===== PROFILE =====

app.patch(
  '/api/profile',
  authenticateUser,
  body('username')
    .isString()
    .trim()
    .notEmpty()
    .withMessage('Username is required'),
  body('email')
    .isString()
    .trim()
    .isEmail()
    .withMessage('Invalid email address'),
  body('currentPassword')
    .isString()
    .notEmpty()
    .withMessage('Current password is required'),
  body('newPassword')
    .optional({ values: 'falsy' })
    .isString()
    .isLength({ min: 8 })
    .withMessage('New password must be at least 8 characters'),
  async (req, res, next) => {
    // Avoid returning password values in validation errors.
    const { validationResult } = await import('express-validator');
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: errors.array()[0].msg,
      });
    }

    return next();
  },
  async (req, res) => {
    const session = await mongoose.startSession();

    try {
      const username = req.body.username.trim().toLowerCase();
      const email = req.body.email.trim().toLowerCase();
      const { currentPassword, newPassword } = req.body;

      let updatedUser;

      await session.withTransaction(async () => {
        const user = await User.findById(req.user.userId).session(session);

        if (!user) {
          throw Object.assign(new Error('User not found'), {
            status: 404,
          });
        }

        const passwordMatches = await bcrypt.compare(
          currentPassword,
          user.passwordHash,
        );

        if (!passwordMatches) {
          throw Object.assign(new Error('Incorrect current password'), {
            status: 401,
          });
        }

        const usernameExists = await User.findOne({
          username,
          _id: { $ne: user._id },
        }).session(session);

        if (usernameExists) {
          throw Object.assign(new Error('Username is already taken'), {
            status: 400,
          });
        }

        const emailExists = await User.findOne({
          email,
          _id: { $ne: user._id },
        }).session(session);

        if (emailExists) {
          throw Object.assign(new Error('Email is already in use'), {
            status: 400,
          });
        }

        const oldUsername = user.username;

        if (oldUsername !== username) {
          await SavedHotel.updateMany(
            { username: oldUsername },
            { $set: { username } },
            { session },
          );

          await Bookings.updateMany(
            { username: oldUsername },
            { $set: { username } },
            { session },
          );

          await StayedHotel.updateMany(
            { username: oldUsername },
            { $set: { username } },
            { session },
          );
        }

        user.username = username;
        user.email = email;

        if (newPassword) {
          user.passwordHash = await bcrypt.hash(newPassword, 10);
        }

        user.resetToken = undefined;
        user.resetTokenExpires = undefined;
        user.tokenVersion = (user.tokenVersion ?? 0) + 1;

        await user.save({ session });

        updatedUser = user;
      });

      const token = jwt.sign(
        {
          userId: updatedUser._id.toString(),
          username: updatedUser.username,
          email: updatedUser.email,
          tokenVersion: updatedUser.tokenVersion,
        },
        process.env.JWT_SECRET,
        { expiresIn: '1d' },
      );

      res.cookie('token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 24 * 60 * 60 * 1000,
      });

      return res.json({
        message: 'Profile updated successfully',
        user: updatedUser.toClient(),
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(400).json({
          error: 'Username or email is already taken',
        });
      }

      if (error.status) {
        return res.status(error.status).json({
          error: error.message,
        });
      }

      console.error(error);

      return res.status(500).json({
        error: 'Could not update profile',
      });
    } finally {
      await session.endSession();
    }
  },
);

app.get('/api/profile/stays', authenticateUser, async (req, res) => {
  try {
    const username = req.user.username;
    await moveCompletedBookingToStayed(username);

    const stays = await StayedHotel.find({ username })
      .sort({ date: -1 })
      .exec();

    return res.json(stays.map((stay) => stay.toClient()));
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'stays did not load' });
  }
});

app.patch(
  '/api/profile/stays/:id/rating',
  authenticateUser,
  async (req, res) => {
    const { rating } = req.body;

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5' });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'stay not found' });
    }

    try {
      const stay = await StayedHotel.findOneAndUpdate(
        { _id: req.params.id, username: req.user.username },
        { rating },
        { new: true, runValidators: true },
      );

      if (!stay) {
        return res.status(404).json({ error: 'stay not found' });
      }

      return res.json(stay.toClient());
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'could not update rating' });
    }
  },
);

app.delete('/api/profile/stays/:id', authenticateUser, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: 'stay not found' });
    }
    const stay = await StayedHotel.findOneAndDelete({
      _id: req.params.id,
      username: req.user.username,
    }).exec();
    if (!stay) return res.status(404).json({ error: 'stay not found' });
    return res.json({ id: stay._id.toString() });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'could not remove stay' });
  }
});
// ===== PROFILE END =====

function validBookingDates(checkIn, checkOut) {
  if (!checkIn && !checkOut) return true;
  if (typeof checkIn !== 'string' || typeof checkOut !== 'string')
    return false;

  const validDate = (date) =>
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date;

  return validDate(checkIn) && validDate(checkOut) && checkOut >= checkIn;
}

// ===== CURRENT BOOKINGS START =====
app.get('/api/bookings', authenticateUser, async (req, res) => {
  //get all bookings
  try {
    await moveCompletedBookingToStayed(req.user.username);
    const bookings = await Bookings.find({
      username: req.user.username,
    }).exec();
    return res.json(bookings.map((b) => b.toClient()));
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'bookings did not load' });
  }
});

app.post(
  //book a hotel to the bookings
  '/api/bookings',
  authenticateUser,
  body('id').notEmpty().withMessage('booking must have an id and name'),
  body('name')
    .isString()
    .trim()
    .notEmpty()
    .withMessage('booking must have an id and name'),
  body(['location', 'description']).optional().isString(),
  validate,
  async (req, res) => {
    try {
            if (!validBookingDates(req.body.checkIn, req.body.checkOut)) {
        return res.status(400).json({
          error: 'Check-out date cannot be before check-in date.',
        });
      }

const username = req.user.username;
      const hotelId = String(req.body.id);

      const alreadyBooked = await Bookings.findOne({
        username,
        hotelId,
      }).exec();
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
        confirmationNumber: req.body.confirmationNumber || '',
        pricePaid: req.body.pricePaid || 0,
        roomType: req.body.roomType || '',
      }).save();

      return res.status(200).json(newBooking.toClient());
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'did not book hotel' });
    }
  },
);

app.post(
  //update a bookings notes, date, time
  '/api/bookings/:id',
  authenticateUser,
  body(['description', 'checkIn', 'checkOut'])
    .isString()
    .withMessage('description, checkIn, and checkOut must be string type'),
  body(['checkInTime', 'checkOutTime']).optional().isString(),
  validate,
  async (req, res) => {
    try {
            if (!validBookingDates(req.body.checkIn, req.body.checkOut)) {
        return res.status(400).json({
          error: 'Check-out date cannot be before check-in date.',
        });
      }

const booking = await Bookings.findOne({
        username: req.user.username,
        hotelId: req.params.id,
      }).exec();
      if (!booking) {
        return res.status(404).json({ error: 'did not find booking' });
      }

      const {
        description,
        checkIn,
        checkOut,
        checkInTime = '',
        checkOutTime = '',
      } = req.body;
      booking.description = description;
      booking.checkIn = checkIn;
      booking.checkOut = checkOut;
      booking.checkInTime = checkInTime;
      booking.checkOutTime = checkOutTime;
      if (req.body.confirmationNumber !== undefined)
        booking.confirmationNumber = req.body.confirmationNumber;
      if (req.body.pricePaid !== undefined)
        booking.pricePaid = Number(req.body.pricePaid) || 0;
      if (req.body.roomType !== undefined) booking.roomType = req.body.roomType;
      await booking.save();

      return res.json(booking.toClient());
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'update error' });
    }
  },
);

app.post('/api/bookings/:id/archive', authenticateUser, async (req, res) => {
  try {
    const booking = await Bookings.findOne({
      username: req.user.username,
      hotelId: req.params.id,
    }).exec();
    if (!booking)
      return res.status(404).json({ error: 'did not find booking' });

    await StayedHotel.updateOne(
      { bookingId: booking._id },
      {
        $setOnInsert: {
          bookingId: booking._id,
          username: booking.username,
          hotelId: booking.hotelId,
          name: booking.name,
          location: booking.location,
          date: booking.checkOut || new Date().toISOString().slice(0, 10),
          description: booking.description || '',
          checkIn: booking.checkIn || '',
          checkOut: booking.checkOut || '',
        },
      },
      { upsert: true },
    ).exec();
    await Bookings.deleteOne({ _id: booking._id }).exec();
    return res.json({ id: booking.hotelId });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'could not archive booking' });
  }
});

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

app.post('/api/bookings/:id/share', authenticateUser, async (req, res) => {
  try {
    const booking = await Bookings.findOne({
      username: req.user.username,
      hotelId: req.params.id,
    }).exec();
    if (!booking)
      return res.status(404).json({ error: 'did not find booking' });

    if (!booking.shareToken) {
      booking.shareToken = crypto.randomBytes(16).toString('hex');
      await booking.save();
    }
    return res.json({ token: booking.shareToken });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'share error' });
  }
});

app.get('/api/shared/:token', async (req, res) => {
  try {
    const booking = await Bookings.findOne({
      shareToken: req.params.token,
    }).exec();
    if (!booking) return res.status(404).json({ error: 'link not found' });

    return res.json({
      name: booking.name,
      location: booking.location,
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      checkInTime: booking.checkInTime,
      checkOutTime: booking.checkOutTime,
      roomType: booking.roomType,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'shared booking error' });
  }
});
// ===== CURRENT BOOKINGS END =====

function sendGooglePlacesError(res, error) {
  if (error.status === 429) {
    return res
      .status(429)
      .json({ error: 'Google Places request limit reached. Try again later.' });
  }
  return res
    .status(502)
    .json({ error: 'Could not load Google Places data. Try again later.' });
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
  if (
    !apiKey ||
    !id.startsWith(googleHotelPrefix) ||
    !/^[\w-]+$/.test(placeId)
  ) {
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
const RESET_TOKEN_EXPIRATION = 15 * 60 * 1000;

app.post('/api/auth/forgot-password', async (req, res) => {
  try {
    const { email } = req.body || {};

    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    const genericResponse = {
      message:
        'If an account exists for that email, a reset link has been sent.',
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

    const user = await User.findOne({
      resetToken: token,
      resetTokenExpires: { $gt: new Date() },
    });
    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired token' });
    }

    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return res
        .status(400)
        .json({ error: 'New password must be at least 8 characters' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.resetToken = undefined;
    user.resetTokenExpires = undefined;
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    await user.save();

    return res.json({ message: 'Password has been reset successfully' });
  } catch (err) {
    console.error(err);
    return res
      .status(500)
      .json({ error: 'An error occurred while resetting the password' });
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
