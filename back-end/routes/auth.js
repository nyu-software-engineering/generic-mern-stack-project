import express from "express"
import bcrypt from "bcryptjs"
import jwt from "jsonwebtoken"
import { body, validationResult } from "express-validator"
import User from "../models/User.js"
import { rateLimit } from "express-rate-limit"

const router = express.Router()

router.post(
  "/auth/register",
  [
    body("name").isString().trim().notEmpty(),
    body("email").isEmail().normalizeEmail(),
    body("password").isString().isLength({ min: 8 }),
    body("securityQuestion")
      .isIn([
        "What was the name of your first pet?",
        "What city were you born in?",
        "What was the name of your elementary school?"
      ]),
    body("securityAnswer")
      .isString()
      .trim()
      .isLength({ min: 3 })
  ],

  async (req, res) => {
    const { password } = req.body || {}

    if (typeof password === "string" && password.length < 8) {
      return res.status(400).json({
        error: "Password must be at least 8 characters long"
      })
    }
const errors = validationResult(req)

if (!errors.isEmpty()) {
  return res.status(400).json({
    error: "Please provide a valid name, email, password (at least 8 characters), security question, and answer (at least 3 characters)"
  })
}
    const { name, email, securityQuestion, securityAnswer } = req.body || {}

  try {
    const normalizedEmail = email.trim().toLowerCase()

    const existingUser = await User.findOne({ email: normalizedEmail })

    if (existingUser) {
      return res.status(409).json({
        error: "An account with this email already exists"
      })
    }

    const passwordHash = await bcrypt.hash(password, 12)

    const securityAnswerHash = await bcrypt.hash(
      securityAnswer.trim().toLowerCase(),
      12
    )

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      username: new User()._id.toString(),
      passwordHash,
      securityQuestion,
      securityAnswerHash
    })

    const token = jwt.sign(
      { userId: user._id.toString() },
      process.env.JWT_SECRET,
      { algorithm: "HS256", expiresIn: "7d" }
    )

    return res.status(201).json({
      message: "Account created successfully",
      token,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email
      }
    })
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        error: "An account with this email already exists"
      })
    }

    console.error("Registration failed:", error)

    return res.status(500).json({
      error: "Unable to create account"
    })
  }
})

router.post("/auth/login", async (req, res) => {
  const { email, password } = req.body || {}

  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    !password
  ) {
    return res.status(400).json({
      error: "Email and password are required",
    })
  }

  try {
    const user = await User.findOne({
      email: email.trim().toLowerCase()
    })

  const passwordMatches = user
    ? await bcrypt.compare(password, user.passwordHash)
    : false

  if (!user || !passwordMatches) {
    return res.status(401).json({
      error: "Invalid email or password",
    })
  }

    const token = jwt.sign(
      { userId: user._id.toString() },
      process.env.JWT_SECRET,
      { algorithm: "HS256", expiresIn: "7d" }
    )

  return res.status(200).json({
    message: "Login successful",
    token,
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email
    }
  })
  } catch (error) {
    console.error("Login failed:", error)

    return res.status(500).json({
      error: "Unable to log in"
    })
  }
})

const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    error: "Too many attempts. Please try again in 15 minutes."
  }
})

router.post("/auth/security-question", resetLimiter, async (req, res) => {
  const { email } = req.body || {}

  if (typeof email !== "string" || !email.trim()) {
    return res.status(400).json({
      error: "Please enter a valid email address"
    })
  }

  try {
    const user = await User.findOne({
      email: email.trim().toLowerCase()
    })

    return res.json({
      question: user?.securityQuestion || null,
      message: "If this account has a security question, it will be displayed."
    })
  } catch (error) {
    console.error("Security question lookup failed:", error)
    return res.status(500).json({
      error: "Unable to retrieve security question"
    })
  }
})

router.post("/auth/reset-password", resetLimiter, async (req, res) => {
  const { email, securityAnswer, newPassword } = req.body || {}

  if (
    typeof email !== "string" ||
    typeof securityAnswer !== "string" ||
    typeof newPassword !== "string" ||
    securityAnswer.trim().length < 3 ||
    newPassword.length < 8
  ) {
    return res.status(400).json({
      error: "Provide your email, security answer, and a new password of at least 8 characters"
    })
  }

  try {
    const user = await User.findOne({
      email: email.trim().toLowerCase()
    })

    const validAnswer = user?.securityAnswerHash
      ? await bcrypt.compare(
          securityAnswer.trim().toLowerCase(),
          user.securityAnswerHash
        )
      : false

    if (!validAnswer) {
      return res.status(400).json({
        error: "Unable to verify the security answer"
      })
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12)
    await user.save()

    return res.json({
      message: "Password reset successfully. You can now log in."
    })
  } catch (error) {
    console.error("Password reset failed:", error)
    return res.status(500).json({
      error: "Unable to reset password"
    })
  }
})

export default router
