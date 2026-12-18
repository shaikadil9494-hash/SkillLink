require('dotenv').config()

const connectDatabase = require('../config/db')
const User = require('../models/User')

async function seedAdmin() {
  const required = ['ADMIN_NAME', 'ADMIN_EMAIL', 'ADMIN_PASSWORD', 'ADMIN_PHONE']
  const missing = required.filter((key) => !process.env[key])
  if (missing.length) {
    throw new Error(`Missing admin seed settings: ${missing.join(', ')}`)
  }
  if (process.env.ADMIN_PASSWORD.length < 12) {
    throw new Error('ADMIN_PASSWORD must be at least 12 characters')
  }

  await connectDatabase()
  const email = process.env.ADMIN_EMAIL.trim().toLowerCase()
  const existing = await User.findOne({ email })
  if (existing) {
    if (existing.role !== 'ADMIN') {
      throw new Error('The configured admin email already belongs to a non-admin account')
    }
    console.log('Admin account already exists; no changes made')
    return
  }

  await User.create({
    name: process.env.ADMIN_NAME,
    email,
    phone: process.env.ADMIN_PHONE,
    password: process.env.ADMIN_PASSWORD,
    role: 'ADMIN',
    address: process.env.ADMIN_ADDRESS || 'Admin office',
    city: process.env.ADMIN_CITY || 'Not specified',
    state: process.env.ADMIN_STATE || 'Not specified',
    pincode: process.env.ADMIN_PINCODE || '0000',
  })
  console.log(`Created admin account: ${email}`)
}

seedAdmin()
  .catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
  .finally(async () => {
    const mongoose = require('mongoose')
    await mongoose.disconnect()
  })
