
import mongoose from 'mongoose'

export async function connectToDatabase(uri, client = mongoose) {
  if (typeof uri !== 'string' || !uri.trim()) {
    return false
  }

  await client.connect(uri, {
    serverSelectionTimeoutMS: 5000
  })

  return true
}
