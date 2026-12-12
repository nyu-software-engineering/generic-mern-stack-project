const mongoose = require("mongoose")
const Schema = mongoose.Schema
const crypto = require('crypto')

const generateInviteCode = () => crypto.randomBytes(3).toString("hex").toUpperCase()
  

//household schema
const HouseholdSchema = new Schema({
householdId: {
    type: Number,
    unique: true,
    required: true,
},
name: {
    type: String,
    required: true
},
address:{
    type: String, 
    required: true,
},
inviteCode:{
    type: String,
    unique: true,
    required: true,
},
owner_id: {
    type: Number, 
    default: null 
},
members_ids: {
    type: [Number],
    default: [],
    index: true,
    
}

})

HouseholdSchema.pre('validate', async function () {
    if (this.inviteCode) return

    for (let i = 0; i < 5; i++) {
        const code = generateInviteCode()
        const taken = await this.constructor.exists({ inviteCode: code })
        if (!taken) {
            this.inviteCode = code
            return
        }
    }
  
  throw new Error('Could not generate a unique invite code')
})

const FIRST_HOUSEHOLD_ID = 100
HouseholdSchema.pre('validate', async function () {
    if (this.householdId) return
    const newest = await this.constructor.findOne().sort({ householdId: -1 })
    this.householdId = newest && newest.householdId
        ? newest.householdId + 1
        : FIRST_HOUSEHOLD_ID
})

const Household = mongoose.model('Household', HouseholdSchema)
module.exports = Household