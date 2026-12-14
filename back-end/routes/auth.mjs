import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.mjs";
import authenticateToken from "../middleware/authenticateToken.mjs";
import { sendPasswordResetEmail } from "../services/email.mjs";
import { getTopicsFromDB } from "../articles-data.mjs";

const router = express.Router();
const SALT_ROUNDS = 10;

router.post("/login", async (req, res) => {
  const body = req.body || {};
  const email = body.email;
  const password = body.password;

  if (!email || !password) {
    res.status(400).json({
      success: false,
      message: "Email and password are required",
    });
  } else {
    try {
      const user = await User.findOne({ email: email });

      let matches = false;
      if (user) {
        matches = await bcrypt.compare(password, user.password);
      }

      if (!matches) {
        // 401 unauthorised
        res.status(401).json({
          success: false,
          message: "Invalid email or password",
        });
      } else {
        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
          expiresIn: "7d",
        });

        res.json({
          success: true,
          message: "Logged in",
          token: token,
          username: user.username,
          email: user.email,
        });
      }
    } catch (err) {
      console.error(err);

      res.status(500).json({
        success: false,
        message: "Could not log in",
      });
    }
  }
});

router.post("/register", async (req, res) => {
  const body = req.body || {};
  const username = body.username;
  const email = body.email;
  const password = body.password;

  if (!username || !email || !password) {
    res.status(400).json({
      success: false,
      message: "Username, email and password are required",
    });
  } else if (password.length < 8) {
    res.status(400).json({
      success: false,
      message: "Password must have at least 8 characters",
    });
  } else {
    try {
      const existingUser = await User.findOne({ email: email });

      if (existingUser) {
        // 409 conflict
        res.status(409).json({
          success: false,
          message: "An account with this email already exists",
        });
      } else {
        const hashed = await bcrypt.hash(password, SALT_ROUNDS);

        const newUser = new User({
          username: username,
          email: email,
          password: hashed,
        });
        await newUser.save();

        // 201 created
        res.status(201).json({
          success: true,
          message: "Account created",
          username: newUser.username,
          email: newUser.email,
        });
      }
    } catch (err) {
      // 11000 duplicate
      if (err.code === 11000) {
        res.status(409).json({
          success: false,
          message: "An account with this email already exists",
        });
      } else {
        console.error(err);
        res.status(500).json({
          success: false,
          message: "Could not create account",
        });
      }
    }
  }
});

// handled by frontend
router.post("/logout", (req, res) => {
  res.json({
    success: true,
    message: "Logged out successfully",
  });
});

router.get("/users/me", authenticateToken, (req, res) => {
  res.json({
    success: true,
    username: req.user.username,
    email: req.user.email,
    favoriteTopics: req.user.favoriteTopics ?? [],
  });
});

router.put("/users/me/favorite-topics", authenticateToken, async (req, res) => {
  const topics = req.body?.topics;

  try {
    const topicOptions = await getTopicsFromDB();

    if (
      !Array.isArray(topics) ||
      topics.some(
        (topic) =>
          !topicOptions.includes(topic) &&
          !req.user.favoriteTopics.includes(topic),
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Provide an array of valid favorite topics",
      });
    }

    req.user.favoriteTopics = [...new Set(topics)];
    await req.user.save();
    return res.json({ success: true, favoriteTopics: req.user.favoriteTopics });
  } catch (error) {
    console.error("Could not save favorite topics:", error);
    return res.status(500).json({
      success: false,
      message: "Could not save favorite topics",
    });
  }
});

router.put("/users/me", authenticateToken, async (req, res) => {
  const body = req.body || {};
  const username = body.username;
  const email = body.email;

  if (!username || !email) {
    res.status(400).json({
      success: false,
      message: "Full name and email are required",
    });
  } else {
    try {
      // duplicate account check
      const emailOwner = await User.findOne({ email: email });

      if (emailOwner && !emailOwner._id.equals(req.user._id)) {
        res.status(409).json({
          success: false,
          message: "An account with this email already exists",
        });
      } else {
        req.user.username = username;
        req.user.email = email;
        await req.user.save();

        res.json({
          success: true,
          message: "Changes saved",
          username: req.user.username,
          email: req.user.email,
        });
      }
    } catch (err) {
      console.error(err);
      res.status(500).json({
        success: false,
        message: "Could not save changes",
      });
    }
  }
});

router.put("/users/me/password", authenticateToken, async (req, res) => {
  const body = req.body || {};
  const currentPassword = body.currentPassword;
  const newPassword = body.newPassword;

  if (!currentPassword || !newPassword) {
    res.status(400).json({
      success: false,
      message: "Current and new password are required",
    });
  } else if (newPassword.length < 8) {
    res.status(400).json({
      success: false,
      message: "New password must have at least 8 characters",
    });
  } else {
    try {
      const passwordMatches = await bcrypt.compare(
        currentPassword,
        req.user.password,
      );

      if (!passwordMatches) {
        res.status(401).json({
          success: false,
          message: "Current password is incorrect",
        });
      } else {
        req.user.password = await bcrypt.hash(newPassword, SALT_ROUNDS);
        await req.user.save();

        res.json({
          success: true,
          message: "Password changed",
        });
      }
    } catch (err) {
      console.error(err);
      res.status(500).json({
        success: false,
        message: "Could not change password",
      });
    }
  }
});

router.post("/forgot-password", async (req, res) => {
  const body = req.body || {};
  const email = body.email;

  if (!email) {
    res.status(400).json({
      success: false,
      message: "Email is required",
    });
  } else {
    try {
      const user = await User.findOne({ email: email });

      if (user) {
        const resetCode = String(
          Math.floor(Math.random() * 90000000) + 10000000,
        );

        user.resetPasswordToken = await bcrypt.hash(resetCode, SALT_ROUNDS);
        user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000);
        await user.save();

        const frontEndUrl =
          process.env.FRONT_END_URL || "http://localhost:5173";
        await sendPasswordResetEmail(
          user.email,
          resetCode,
          frontEndUrl +
            "/reset-password?email=" +
            encodeURIComponent(user.email),
        );
      }

      res.json({
        success: true,
        message:
          "If an account uses that email, we've sent it a code to reset the password",
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({
        success: false,
        message: "Something went wrong, please try again",
      });
    }
  }
});

router.post("/reset-password", async (req, res) => {
  const body = req.body || {};
  const email = body.email;
  const code = body.code;
  const newPassword = body.newPassword;

  if (!email || !code || !newPassword) {
    res.status(400).json({
      success: false,
      message: "Email, code and new password are required",
    });
  } else if (newPassword.length < 8) {
    res.status(400).json({
      success: false,
      message: "New password must have at least 8 characters",
    });
  } else {
    try {
      const user = await User.findOne({ email: email });

      if (
        !user ||
        !user.resetPasswordToken ||
        user.resetPasswordExpires.getTime() < Date.now()
      ) {
        res.status(400).json({
          success: false,
          message: "This code is invalid or has expired",
        });
      } else {
        const codeMatches = await bcrypt.compare(
          String(code),
          user.resetPasswordToken,
        );

        if (!codeMatches) {
          res.status(400).json({
            success: false,
            message: "Wrong code",
          });
        } else {
          user.password = await bcrypt.hash(newPassword, SALT_ROUNDS);

          user.resetPasswordToken = undefined;
          user.resetPasswordExpires = undefined;
          await user.save();

          res.json({
            success: true,
            message: "Password reset successfully",
          });
        }
      }
    } catch (err) {
      console.error(err);
      res.status(500).json({
        success: false,
        message: "Could not reset password",
      });
    }
  }
});

export default router;
