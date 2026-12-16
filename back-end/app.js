const express = require("express")
const mongoose = require("mongoose")
const bcrypt = require("bcryptjs")
const multer = require("multer")
const Service = require("./Service")
const { body, query, matchedData, validationResult } = require("express-validator")
const cookieParser = require("cookie-parser")
const jwt = require("jsonwebtoken")
const passport = require("passport")
const { jwtStrategy, sessionCookieName } = require("./config/jwt-config")
const { uploadsFolder } = require("./config/uploads")
const path = require("path")
const categories = require("./categories.json")
const { SORT_OPTIONS, sortServices } = require("./serviceSort")
const { DAYS, TIMES_OF_DAY, filterServices } = require("./serviceFilter")

const User = require("./models/User")

const Profile = require("./models/Profile")

const app = express()

const sessionSeconds = 60 * 60
const sessionCookieOptions = {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api"
}
const requireAuth = passport.authenticate("jwt", { session: false })

const photoTypes = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" }

// the file name comes from the checked photo type, so an upload can never be served back as a page or script
const storage = multer.diskStorage({
    destination: uploadsFolder,
    filename: function (req,file,cb) {
        cb(null, `${Date.now()}${photoTypes[file.mimetype]}`)
    }
})

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => photoTypes[file.mimetype]
        ? cb(null, true)
        : cb(new multer.MulterError("LIMIT_UNEXPECTED_FILE", file.fieldname))
})

//make passport use jwt for authentication
passport.use(jwtStrategy)
app.use(express.json())
app.use(cookieParser())
//use passport middleware
app.use(passport.initialize())

app.use("/api/uploads", express.static(uploadsFolder))

// optional filter for GET /api/services that can be given at most once; an empty value means "no filter"
const filterQuery = fields => query(fields).optional({ values: "falsy" })
    .not().isArray().withMessage("Each search filter can only be given once").bail()

const serviceFilterRules = [
    filterQuery("category")
        .isIn(categories).withMessage("Category does not exist"),
    filterQuery(["minPrice", "maxPrice"])
        .isFloat({ min: 0 }).withMessage("Prices must be nonnegative numbers").toFloat(),
    filterQuery("maxPrice")
        .custom((maxPrice, { req }) => !req.query.minPrice || Number(maxPrice) >= Number(req.query.minPrice))
        .withMessage("Maximum price must not be less than the minimum price"),
    filterQuery("minRating")
        .isFloat({ min: 0, max: 5 }).withMessage("Minimum rating must be between 0 and 5").toFloat(),
    filterQuery("day")
        .isIn(DAYS).withMessage(`Day must be one of: ${DAYS.join(", ")}`),
    filterQuery("time")
        .isIn(Object.keys(TIMES_OF_DAY)).withMessage(`Time must be one of: ${Object.keys(TIMES_OF_DAY).join(", ")}`)
]

app.get("/api/services", serviceFilterRules, async(req, res) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
        return res.status(400).json({ error: errors.array()[0].msg })
    }

    const { sort, q = "" } = req.query

    if (sort !== undefined && !SORT_OPTIONS.includes(sort)) {
        return res.status(400).json({ error: `Sort must be one of: ${SORT_OPTIONS.join(", ")}` })
    }

    if (typeof q !== "string" || q.length > 100) {
        return res.status(400).json({ error: "Search keyword must be text of at most 100 characters" })
    }
    // res.send("CampusMart Server is Running!")

    const databaseServices = await Service.find().lean()
    const profiles = await Profile.find().lean()
    const serviceWithProviders = databaseServices.map(service => {
        const user = profiles.find(profile => profile.id === service.userId)

        return {
            ...service,
            provider: user ? user.full_name: service.provider
        }
    })
    const matchingServices = filterServices(serviceWithProviders, { ...matchedData(req, { locations: ["query"] }), q })
    res.json(sort ? sortServices(matchingServices, sort) : matchingServices)
})

app.get("/api/services/:id", async (req, res) => {
    const id = Number(req.params.id)

    if (!Number.isInteger(id) || id < 1) {
        return res.status(400).json({ error: "Service id must be a positive whole number" })
    }

    const service = await Service.findOne({ id }).lean()

    if (!service) {
        return res.status(404).json({ error: "Service not found" })
    }

    const profile = await Profile.findOne({ id: service.userId })
    res.json({ ...service, provider: profile ? profile.full_name : service.provider })
})

app.get("/api/services/:id/reviews", async (req, res) => {
    const id = Number(req.params.id)

    if (!Number.isInteger(id) || id < 1) {
        return res.status(400).json({error: "Serivce id must be a positive whole number"})
    }

    const service = await Service.findOne({id}).lean()

    if(!service) {
        return res.status(404).json({error: "Service not found"})
    }

    const reviews = (service.reviews ?? []).map(function (review) {
        return {
            id: review._id,
            rating: review.rating,
            text: review.text,
            createdAt: review.createdAt
        }
    })

    res.json(reviews)
})

app.get("/api/services/:id/reviews/mine", requireAuth, async (req, res) => {
    const id = Number(req.params.id)
    if (!Number.isInteger(id) || id < 1) {
        return res.status(400).json({ error: "Service id must be a positive whole number" })
    }

    const review = await Service.exists({ id, "reviews.authorId": req.user.id })
    res.json({ alreadyReviewed: Boolean(review) })
})

app.post("/api/services/:id/reviews", requireAuth, async (req,res) => {
    const id = Number(req.params.id)
    const {rating, text} = req.body ?? {}

    if (!Number.isInteger(id) || id < 1){
        return res.status(400).json({error: "Service id must be a positive whole number"})
    }
    if (!Number.isFinite(rating) || rating < 1 || rating > 5 ||  Number(rating.toFixed(2)) !== rating){
        return res.status(400).json({ error: "Enter a rating from 1 to 5 with up to two decimal places" })
    }
    if (typeof text !== "string" || !text.trim()){
        return res.status(400).json({ error: "Enter a review" })
    }

    const service = await Service.findOne({id})
    if (!service){
        return res.status(404).json({ error: "Service not found" })
    }
    
    if (service.reviews.some(review => review.authorId?.equals(req.user.id))) {
        return res.status(409).json({ error: "You already reviewed this service." })
    }

    service.reviews.push({
        authorId: req.user.id,
        rating,
        text: text.trim()
    })

    let total = 0
    for (const review of service.reviews){
        total += review.rating
    }

    service.numReviews = service.reviews.length
    service.rating = total/service.numReviews

    try {
        await service.save()
    } catch (error) {
        if (error instanceof mongoose.Error.VersionError) {
            return res.status(409).json({ error: "Reviews changed. Refresh and try again." })
        }
        throw error
    }

    res.status(201).json({rating: service.rating, numReviews: service.numReviews})

})

app.use("/api/profile", require("./profileRoutes"))

// checks a new listing before it is saved; works for both JSON and multipart form data
const newServiceRules = [
    body("title")
        .isString().withMessage("Title is required").bail()
        .trim()
        .isLength({ min: 1, max: 100 }).withMessage("Title must be between 1 and 100 characters"),
    body("description").optional()
        .isString().withMessage("Description must be text").bail()
        .trim()
        .isLength({ max: 1000 }).withMessage("Description must be at most 1000 characters"),
    body("category")
        .isIn(categories).withMessage("Category does not exist"),
    body("userId")
        .isInt({ min: 1 }).withMessage("User does not exist").bail()
        .toInt(),
    body("price")
        .not().isArray().withMessage("Price should be a nonnegative number").bail()
        .isFloat({ min: 0 }).withMessage("Price should be a nonnegative number").bail()
        .toFloat(),
    body("priceUnit").optional({ values: "falsy" })
        .isIn(["hour", "session", "item"]).withMessage("Price unit must be hour, session or item")
]

app.post("/api/services", upload.array("photos", 1), newServiceRules, async (req, res) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
        return res.status(400).json({ error: errors.array()[0].msg })
    }

    // only keep the fields a seller is allowed to set, so a request cannot set its own rating or featured status
    const newService = matchedData(req, { locations: ["body"] })
    const user = await Profile.findOne({ id: newService.userId })

    if(!user) {
        return res.status(400).json({error: "User does not exist"})
    }

    const databaseServices = await Service.find().lean()

    let nextId = 1
    for (const service of databaseServices) {
        if(service.id >= nextId){
            nextId = service.id + 1
        }
    }
    newService.id = nextId
    newService.createdAt = new Date().toISOString().slice(0, 10)
    newService.numReviews = 0
    newService.rating = null
    newService.status = "Active"
    newService.recent = true
    newService.featured = false
    newService.availability = {
        days: [],
        startTime: "",
        endTime: ""
    }
    if (req.files && req.files.length > 0) {
        newService.workSample = "/api/uploads/" + req.files[0].filename
    }
    const savedService = await Service.create(newService)
    const responseService = savedService.toObject()
    responseService.provider = user.full_name
    res.json(responseService)
    // console.log(req.files)
})

//Registration routes
const registrationRules = [
    body("email")
        .isString().withMessage("Enter an email address.").bail()
        .trim()
        .isEmail().withMessage("Enter a valid email address.").bail()
        .matches(/\.edu$/i).withMessage("Enter a university .edu email address."),
    body("password")
        .isString().withMessage("Enter a password.").bail()
        .custom(password => password.length >= 8 && !bcrypt.truncates(password))
        .withMessage("Use at least 8 characters and at most 72 bytes for your password.")
]

app.post("/api/auth/register", registrationRules, async (req, res) => {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
        return res.status(400).json({ error: errors.array()[0].msg })
    }

    const { email, password } = req.body

    try{
        const passwordHash = await bcrypt.hash(password, 10)
        const user = await User.create({ email, passwordHash })
        res.status(201).json({ user: { email: user.email } })
    }catch(error){
        if (error.code === 11000) {
            return res.status(400).json({ error: "An account already exists for this email." })
        }
        return res.status(500).json({ error: "Could not create your account." })
    }
    
})

//Login routes
app.post("/api/auth/login", async (req, res) => {
    const { email, password } = req.body ?? {}

    if (!email || !password || typeof email !== "string" || typeof password !== "string") {
        res.status(400)
        res.json({ error: "Enter an email and password." })
        return
    }

    const normalizedEmail = email.trim().toLowerCase()

    try {
        const user = await User.findOne({ email: normalizedEmail })

        if (!user || bcrypt.truncates(password) ||
            !(await bcrypt.compare(password, user.passwordHash))) {
            res.status(401)
            res.json({ error: "Invalid email or password" })
            return
        }

        const token = jwt.sign(
            { email: user.email },
            process.env.JWT_SECRET,
            {
                algorithm: "HS256",
                subject: String(user._id),
                expiresIn: sessionSeconds
            }
        )

        res.cookie(sessionCookieName, token, {
            ...sessionCookieOptions,
            maxAge: sessionSeconds * 1000
        })

        return res.status(200).json({ user: { email: user.email } })
    } catch (error) {
        return res.status(500).json({ error: "Could not log in." })
    }
})

//Logout routes
app.post("/api/auth/logout", (req, res) => {
    res.clearCookie(sessionCookieName, sessionCookieOptions)
    res.status(200).json({ success: true })
})

//Forgot password and reset password routes
app.use("/api/auth", require("./passwordResetRoutes"))

//check login session status
app.get("/api/auth/me", requireAuth, (req, res) => {
        res.set("Cache-Control", "no-store")
        res.json({ user: { email: req.user.email } })
    }
)

app.get("/api/categories", (req, res) => {
    res.json(categories)
})

app.use("/api/bookings", require("./bookingRoutes"))

// lets the deployment check that the server is running and can reach the database
app.get("/api/health", (req, res) => {
    const databaseConnected = mongoose.connection.readyState === mongoose.ConnectionStates.connected
    res.status(databaseConnected ? 200 : 503).json({
        status: databaseConnected ? "ok" : "unavailable",
        database: databaseConnected ? "connected" : "disconnected"
    })
})

// unknown API routes get a JSON error instead of the default HTML page
app.use("/api", (req, res) => {
    res.status(404).json({ error: "Not found" })
})

if (process.env.NODE_ENV === "production") {
    const frontendPath = path.join(__dirname, "../front-end/dist")

    app.use(express.static(frontendPath))

    app.get(/.*/, (req, res) => {
        res.sendFile(path.join(frontendPath, "index.html"))
    })
}

// errors thrown in any route, such as a lost database connection, become a JSON error without internal details
app.use((error, req, res, next) => {
    if (res.headersSent) {
        return next(error)
    }

    if (error instanceof multer.MulterError) {
        return res.status(400).json({ error: "Could not upload the photo" })
    }

    if (error.type === "entity.parse.failed") {
        return res.status(400).json({ error: "Request body is not valid JSON" })
    }

    console.error(error)
    res.status(500).json({ error: "Something went wrong on our end. Please try again." })
})

module.exports = app
