import mongoose from 'mongoose';

// shared by everyone until auth does user id
const savedHotelSchema = new mongoose.Schema({
  hotelId: { type: String, required: true, unique: true }, // e.g. '5'
  name: { type: String, required: true },
  location: { type: String, default: '' },
  date: { type: String, default: '' },
  description: { type: String, default: '' },
  imageSrc: { type: String, default: '' },
});

//since fornt end uses.id
savedHotelSchema.methods.toClient = function () {
  return {
    id: this.hotelId,
    name: this.name,
    location: this.location,
    date: this.date,
    description: this.description,
    imageSrc: this.imageSrc,
  };
};

export default mongoose.model('SavedHotel', savedHotelSchema);