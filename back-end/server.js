require("dotenv").config()

const mongoose = require("mongoose")
const app = require("./app")
const Service = require("./Service")
const Booking = require("./models/Booking")
const Profile = require("./models/Profile")

const port = process.env.PORT || 3000
const requiredSettings = ["MONGODB_URI", "JWT_SECRET"]

async function startServer(){
    const missingSettings = requiredSettings.filter(name => !process.env[name])
    if (missingSettings.length > 0) {
        console.error(`Missing settings in back-end/.env: ${missingSettings.join(", ")}`)
        process.exit(1)
    }

    try {
        await mongoose.connect(process.env.MONGODB_URI)
        await Service.init()
        await Booking.init()
        await Profile.init()
        console.log("Connected to MongoDB")

        app.listen(port, ()=>{
            console.log(`Server Running on Port: ${port}`)
        })
    } catch (error) {
        console.error("Could not connect to MongoDB:", error.message)
        process.exit(1)
    }
}

startServer()
