
import mongoose from 'mongoose'
import { randomUUID } from 'node:crypto'
import User from './models/User.js'

export function createUserStore({
  model = User,
  useMongo = mongoose.connection.readyState === 1
} = {}) {
  const users = []

  return {
    async findByEmail(email) {
      if (useMongo) {
        return model.findOne({ email })
      }

      return users.find(user => user.email === email) || null
    },

    async findById(id) {
      if (useMongo) {
        if (!mongoose.isValidObjectId(id)) return null
        return model.findById(id)
      }

      return users.find(user => user.id === id) || null
    },

    async create(data) {
      if (useMongo) {
        return model.create(data)
      }

      if (users.some(user => user.email === data.email)) {
        const error = new Error('This email is already registered.')
        error.code = 11000
        throw error
      }

      const user = {
        id: randomUUID(),
        tokenVersion: 0,
        ...data
      }

      users.push(user)
      return user
    },

    async save(user) {
      if (useMongo) {
        await user.save()
      }

      return user
    }
  }
}