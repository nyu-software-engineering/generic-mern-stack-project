import mongoose from 'mongoose';

// shared by everyone until auth does user id
const savedHotelSchema = new mongoose.Schema({
  username: { type: String, required: true },
  hotelId: { type: String, required: true},
  name: { type: String, required: true },
  location: { type: String, default: '' },
  date: { type: String, default: '' },
  description: { type: String, default: '' },
  imageSrc: { type: [String], default: [] },
  visited: { type: Boolean, default: false },
});

savedHotelSchema.index({ username: 1, hotelId: 1 }, { unique: true });

//since fornt end uses.id
savedHotelSchema.methods.toClient = function () {
  return {
    id: this.hotelId,
    name: this.name,
    location: this.location,
    date: this.date,
    description: this.description,
    imageSrc: this.imageSrc,
    visited: this.visited,
  };
};

export default mongoose.model('SavedHotel', savedHotelSchema);