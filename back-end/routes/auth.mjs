import express from "express";
import User from "../models/User.mjs";

const router = express.Router();

const mockUser = {
  username: "John Smith",
  email: "johnsmith@example.com",
  password: "password",
};
const users = [mockUser];
let currentUser = null;

router.post("/login", (req, res) => {
  const body = req.body || {};
  const email = body.email;
  const password = body.password;

  const foundUser = users.find((user) => user.email === email);
  if (foundUser && foundUser.password === password) {
    // TODO connect to db
    currentUser = foundUser;

    res.json({
      success: true,
      message: "Logged in",
      username: foundUser.username,
      email: foundUser.email,
    });
  } else {
    res.status(401).json({
      success: false,
      message: "Invalid email or password",
    });
  }
});

router.post("/register", (req, res) => {
  // TODO connect registration to db
  const body = req.body || {};
  const username = body.username;
  const email = body.email;
  const password = body.password;

  if (!username || !email || !password) {
    res.status(400).json({
      success: false,
      message: "Username, email and password are required",
    });
  } else {
    users.push({
      username: username,
      email: email,
      password: password,
    });

    res.json({
      success: true,
      message: "Registration received",
      username: username,
      email: email,
    });
  }
});

router.post("/logout", (req, res) => {
  // TODO connect logout to db
  currentUser = null;

  res.json({
    success: true,
    message: "Logged out successfully",
  });
});

router.get("/users/me", (req, res) => {
  // TODO connect logged in user to db
  if (!currentUser) {
    res.status(401).json({
      success: false,
      message: "Not logged in",
    });
  } else {
    res.json({
      success: true,
      username: currentUser.username,
      email: currentUser.email,
    });
  }
});

router.put("/users/me", (req, res) => {
  // TODO connect account changes to db
  const body = req.body || {};
  const username = body.username;
  const email = body.email;

  if (!currentUser) {
    res.status(401).json({
      success: false,
      message: "Not logged in",
    });
  } else if (!username || !email) {
    res.status(400).json({
      success: false,
      message: "Full name and email are required",
    });
  } else {
    currentUser.username = username;
    currentUser.email = email;

    res.json({
      success: true,
      message: "Changes saved",
      username: currentUser.username,
      email: currentUser.email,
    });
  }
});

router.put("/users/me/password", async (req, res) => {
  const body = req.body || {};
  const currentPassword = body.currentPassword;
  const newPassword = body.newPassword;

  if (!currentUser) {
    res.status(401).json({
      success: false,
      message: "Not logged in",
    });
  } else if (!currentPassword || !newPassword) {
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
      const user = await User.findOne({ email: currentUser.email });

      if (!user) {
        res.status(404).json({
          success: false,
          message: "Account not found in the database",
        });
      } else if (user.password !== currentPassword) {
        res.status(401).json({
          success: false,
          message: "Current password is incorrect",
        });
      } else {
        user.password = newPassword;
        await user.save();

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

export default router;
