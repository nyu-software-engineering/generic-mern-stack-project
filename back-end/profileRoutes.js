const express = require("express")
const passport = require("passport")
const { body, matchedData, validationResult } = require("express-validator")
const multer = require("multer")
const { randomUUID } = require("node:crypto")
const Profile = require("./models/Profile")
const { uploadsFolder } = require("./config/uploads")

const router = express.Router()
const requireAuth = passport.authenticate("jwt", { session: false})

const Service = require("./Service")

async function findOrCreateProfile(user) {
    for (let attempt = 0; attempt<5; attempt++) {
        const existing = await Profile.findOne({ user: user.id})
        if (existing) return existing

        const last = await Profile.findOne().sort({ id: -1 })
        try {
            return await Profile.create({
                id: last ? last.id + 1 : 1,
                user: user.id,
                full_name: user.email.split("@")[0],
                email: user.email
            })
        } catch (error) {
            if (error.code !== 11000) throw error
        }
    }
    throw new Error("Could not create profile")
}

// /api/profile/me to get current user's profile
router.get("/me", requireAuth, async (req, res) => {
    try {
        res.json(await findOrCreateProfile(req.user))
    } catch {
        res.status(500).json({ error: "Could not load your profile." })
    }
})

router.get("/me/services", requireAuth, async (req, res) => {
    try {
        const profile = await findOrCreateProfile(req.user)
        res.json(await Service.find({ userId: profile.id }))
    } catch {
        res.status(500).json({ error: "Could not load your services." })
    }
})

const photoTypes = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" }

const upload = multer({
    storage: multer.diskStorage({
        destination: uploadsFolder,
        filename: (req, file, cb) => cb(null, randomUUID() + photoTypes[file.mimetype])
    }),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) =>
        photoTypes[file.mimetype] ? cb(null, true) : cb(new Error("Unsupported photo type"))
}).single("photo")

function uploadPhoto(req, res, next) {
    upload(req, res, error => {
        if (error) return res.status(400).json({ error: "Upload a JPG, PNG or WebP photo under 5 MB." })
        next()
    })
}

const profileRules = [
    body("full_name").optional()
        .isString().withMessage("Full name must be text.").bail()
        .trim().isLength({min: 1, max: 100}).withMessage("Enter a name of up to 100 characters."),
    body("university").optional()
        .isString().withMessage("University must be text.").bail()
        .trim().isLength({ min: 1, max: 100 }).withMessage("Enter a university of up to 100 characters."),
    body("bio").optional()
        .isString().withMessage("Bio must be text.").bail()
        .trim().isLength({ max: 500 }).withMessage("Keep your bio to 500 characters.")
]

router.patch("/me", requireAuth, uploadPhoto, profileRules, async (req, res) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
        return res.status(400).json({ error: errors.array()[0].msg })
    }

    // only contains the fields listed in profileRules
    const changes = matchedData(req, { locations: ["body"] })
    if (req.file) changes.profile_picture = "/api/uploads/" + req.file.filename
    if (Object.keys(changes).length === 0) {
        return res.status(400).json({ error: "No profile changes were sent." })
    }

    try {
        const profile = await Profile.findOneAndUpdate(
            { user: req.user.id },
            { $set: changes },
            { returnDocument: "after", runValidators: true }
        )
        if (!profile) return res.status(404).json({ error: "Profile not found." })
        res.json(profile)
    } catch {
        res.status(500).json({ error: "Could not save your profile." })
    }
})

// /api/profile/:id to view another user's public profile
router.get("/:id", requireAuth, async (req, res) => {
    const id = Number(req.params.id)
    if (!Number.isInteger(id)) {
        return res.status(404).json({ error: "Profile not found." })
    }

    try {
        const profile = await Profile.findOne({ id })
        if (!profile) return res.status(404).json({ error: "Profile not found." })

        // only send public fields, so no email or account id
        const { full_name, university, bio, profile_picture } = profile
        res.json({ id, full_name, university, bio, profile_picture })
    } catch {
        res.status(500).json({ error: "Could not load this profile." })
    }
})

module.exports = router
