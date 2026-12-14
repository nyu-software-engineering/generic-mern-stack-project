import mongoose from 'mongoose'

const answerSchema = new mongoose.Schema({
  question: {
    type: String,
    required: true,
    trim: true,
    maxlength: 140
  },
  ownerId: String,
  title: String,
  description: String,
  selectedCountries: [String],
  sources: [{
    title: String,
    url: String
  }]
}, {
  timestamps: true
})

export default mongoose.model('Answer', answerSchema)
