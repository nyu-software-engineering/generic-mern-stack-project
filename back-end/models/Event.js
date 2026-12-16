import mongoose from "mongoose"

const eventSchema = new mongoose.Schema({
  id: {
    type: Number,
    required: true,
    unique: true
  },
  hobbyId: {
    type: Number,
    required: true
  },
  hobby: {
    type: String,
    required: true
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  host: {
    type: String,
    required: true
  },
  day: {
    type: String,
    required: true
  },
  time: {
    type: String,
    required: true
  },
  location: {
    type: String,
    required: true
  },
  latitude: { type: Number, min: -90, max: 90 },
  longitude: { type: Number, min: -180, max: 180 },
  going: {
    type: Number,
    default: 0,
    min: 0
  },
  capacity: {
    type: Number,
    required: true,
    min: 1
  },
  description: {
    type: String,
    default: ""
  }
})

const Event = mongoose.model("Event", eventSchema)

export default Event
