import mongoose from 'mongoose';

const staySchema = new mongoose.Schema({
  bookingId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    unique: true,
  },
  username: { type: String, required: true },
  hotelId: { type: String, required: true },
  name: { type: String, required: true },
  location: { type: String, default: '' },
  date: { type: String, required: true },
  description: { type: String, default: '' },
  checkIn: { type: String, default: '' },
  checkOut: { type: String, default: '' },
  rating: { type: Number, min: 1, max: 5, default: null },
});

staySchema.methods.toClient = function () {
  return {
    id: this._id.toString(),
    user: this.username,
    hotelId: this.hotelId,
    hotel: this.name,
    city: this.location,
    date: this.date,
    description: this.description,
    checkIn: this.checkIn,
    checkOut: this.checkOut,
    rating: this.rating,
  };
};

export default mongoose.model('StayedHotel', staySchema);
