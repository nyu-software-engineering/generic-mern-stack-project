
import mongoose from 'mongoose'

const mapSchema = new mongoose.Schema({
  number: Number,
  id: String,
  ownerId: String,
  name: String,
  title: String,
  asset: mongoose.Schema.Types.Mixed,
  selectedCountries: [String],
  styleId: String,
  subtitle: String,
  imageStyle: String,
  research: {
    type: new mongoose.Schema({
      answerId: String,
      question: String,
      description: String,
      selectedCountries: [String],
      sources: [{ _id: false, title: String, url: String }]
    }, { _id: false }),
    default: undefined
  },
  legendLabels: {
  type: [String],
  default: ['Highlighted regions', 'Other regions']
} ,
  collaborators: {
    type: [String],
    default: []
  }

},{
  timestamps: true
})

export default mongoose.model('Map', mapSchema)
