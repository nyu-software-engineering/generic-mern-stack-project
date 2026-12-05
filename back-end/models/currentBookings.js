import mongoose from 'mongoose';

// shared by everyone until auth does user id
const bookingSchema = new mongoose.Schema({
  username: { type: String, required: true },
  hotelId: { type: String, required: true},
  name: { type: String, required: true },
  location: { type: String, default: '' },
  checkIn: { type: String, default: '' },
  checkOut: { type: String, default: '' },
  checkInTime: { type: String, default: '' },
  checkOutTime: { type: String, default: '' },
  description: { type: String, default: '' },
  imageSrc: { type: String, default: '' },
});

bookingSchema.index({ username: 1, hotelId: 1 }, { unique: true });

//since fornt end uses.id
bookingSchema.methods.toClient = function () {
  return {
    id: this.hotelId,
    name: this.name,
    location: this.location,
    checkIn: this.checkIn,
    checkOut: this.checkOut,
    checkInTime: this.checkInTime,
    checkOutTime: this.checkOutTime,
    description: this.description,
    imageSrc: this.imageSrc,
  };
};

export default mongoose.model('Bookings', bookingSchema);