const Household = require("../models/Household");

const MAX_NAME_LENGTH = 50

const createHousehold =  async (form = {}, HouseholdModel = Household) => {
    const name = String(form.name || "").trim()
    const address = String(form.address || "").trim()
    const errors = {}

    if (!name) {
        errors.name = "Household name is required"
    } else if (name.length > MAX_NAME_LENGTH) {
        errors.name = `Household name must be ${MAX_NAME_LENGTH} characters or less`
    }
    if (!address) {
        errors.address = 'Address is required'
    }
    if (Object.keys(errors).length > 0) {
        return { errors }
    }

    const saved = await HouseholdModel.create({
        name,
        address,
        owner_id: form.ownerId ?? null,
        members_ids: form.ownerId ? [form.ownerId] : [],
    })
    return {
        household: {
            household_id: saved.householdId,
            name: saved.name,
            address: saved.address,
            invite_code: saved.inviteCode,
            owner_id: saved.owner_id,
            members_ids: saved.members_ids
        },
        inviteLink: `/join-household?code=${saved.inviteCode}`,
  }
}
const findHouseholdByInviteCode = async (code, HouseholdModel = Household) => {
  const inviteCode = String(code || '').trim().toUpperCase()
  if (!inviteCode) return null
  return HouseholdModel.findOne({ inviteCode })
}

const joinHousehold = async (code, memberId, HouseholdModel = Household) => {
  const inviteCode = String(code || '').trim().toUpperCase()
  if (!inviteCode || !memberId) return null
  return HouseholdModel.findOneAndUpdate(
    { inviteCode },
    { $addToSet: { members_ids: Number(memberId) } },
    { new: true }
  )
}

const findHouseholdsForMember = async (memberId, HouseholdModel = Household) => {
  return HouseholdModel.find({ members_ids: Number(memberId) })
}

const findHouseholdById = async (householdId, HouseholdModel = Household) => {
  const id = Number(householdId)
  if (!Number.isInteger(id)) return null
  return HouseholdModel.findOne({ householdId: id })
}

module.exports = {
    createHousehold, findHouseholdByInviteCode, joinHousehold, findHouseholdsForMember, findHouseholdById
}
