/*
 * Tests for utils/auth.js and utils/validation.js (#8, #9).
 */
import { expect } from 'chai'
import { User } from '../models/index.js'
import { findUserByEmail, hashPassword, normalizeEmail, passwordMatches } from '../utils/auth.js'
import { DEMO_USER_ID } from './helpers.js'
import { isBlank, isValidEmail, isValidPassword } from '../utils/validation.js'

describe('utils/auth.js', () => {
  it('hashes a password so the original is not stored, and can check it later', async () => {
    const hash = await hashPassword('correct horse')
    expect(hash).to.not.include('correct horse')
    expect(await passwordMatches('correct horse', hash)).to.equal(true)
    expect(await passwordMatches('wrong horse', hash)).to.equal(false)
  })

  it('the demo user password matches its stored hash', async () => {
    const demo = await User.findById(DEMO_USER_ID)
    expect(await passwordMatches('password123', demo.passwordHash)).to.equal(true)
  })

  it('finds users by email, ignoring case and spaces', async () => {
    expect(normalizeEmail('  Alex@Example.COM ')).to.equal('alex@example.com')
    expect((await findUserByEmail(' ALEX.MORGAN@university.example ')).id).to.equal(DEMO_USER_ID)
    expect(await findUserByEmail('nobody@example.com')).to.equal(null)
  })
})

describe('utils/validation.js', () => {
  it('isBlank() is true for missing, non-text and whitespace-only values', () => {
    expect(isBlank(undefined)).to.equal(true)
    expect(isBlank(42)).to.equal(true)
    expect(isBlank('   ')).to.equal(true)
    expect(isBlank('x')).to.equal(false)
  })

  it('isValidEmail() accepts real-looking emails only', () => {
    expect(isValidEmail('a@b.co')).to.equal(true)
    expect(isValidEmail('not-an-email')).to.equal(false)
    expect(isValidEmail('')).to.equal(false)
  })

  it('isValidPassword() needs at least 8 characters', () => {
    expect(isValidPassword('12345678')).to.equal(true)
    expect(isValidPassword('1234567')).to.equal(false)
    expect(isValidPassword(undefined)).to.equal(false)
  })
})
