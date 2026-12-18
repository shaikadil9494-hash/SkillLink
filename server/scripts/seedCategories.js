require('dotenv').config()
const mongoose = require('mongoose')
const Category = require('../models/Category')
const WorkerProfile = require('../models/WorkerProfile')
const { normalizeText } = require('../utils/serviceCategories')

const defaultCategories = [
  ['Electrician', 'Electrical installation, maintenance, and repair.'],
  ['Plumber', 'Plumbing installation, maintenance, and repair.'],
  ['Carpenter', 'Furniture, cabinetry, and woodwork services.'],
  ['Painter', 'Interior and exterior painting services.'],
  ['AC Technician', 'Air-conditioning installation and repair.'],
  ['Cleaning Services', 'Home and property cleaning services.'],
  ['Home Appliance Repair', 'Repair and maintenance for home appliances.'],
  ['Beautician', 'At-home beauty and personal care services.'],
  ['Pest Control', 'Residential pest inspection and treatment.'],
  ['Gardening', 'Garden care, landscaping, and maintenance.'],
  ['Computer Repair', 'Computer setup, repair, and troubleshooting.'],
  ['Other Home Services', 'Other local home and personal services.'],
]

async function migrateLegacyCategories() {
  const collection = mongoose.connection.db.collection(Category.collection.name)
  const documents = await collection.find({}).toArray()
  const groups = new Map()
  for (const document of documents) {
    const categoryName = document.categoryName || document.name
    if (!categoryName) continue
    const key = normalizeText(categoryName)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(document)
  }

  for (const [nameNormalized, group] of groups) {
    const canonical = group.find((document) => document.name) || group[0]
    const duplicates = group.filter((document) => document._id.toString() !== canonical._id.toString())
    for (const duplicate of duplicates) {
      await WorkerProfile.updateMany(
        { serviceCategoryIds: duplicate._id },
        { $addToSet: { serviceCategoryIds: canonical._id } },
      )
      await WorkerProfile.updateMany(
        { serviceCategoryIds: duplicate._id },
        { $pull: { serviceCategoryIds: duplicate._id } },
      )
      await collection.deleteOne({ _id: duplicate._id })
    }

    const categoryName = group.find((document) => document.categoryName)?.categoryName || canonical.name
    await collection.updateOne(
      { _id: canonical._id },
      {
        $set: {
          name: categoryName,
          categoryName,
          nameNormalized,
          description: group.find((document) => document.description)?.description || '',
          categoryImage: group.find((document) => document.categoryImage)?.categoryImage || '',
          isActive: group.some((document) => document.isActive !== false),
          updatedAt: new Date(),
        },
        $setOnInsert: { createdAt: canonical.createdAt || new Date() },
      },
    )
  }
}

async function seedDefaultCategories() {
  for (const [categoryName, description] of defaultCategories) {
    const nameNormalized = normalizeText(categoryName)
    await Category.updateOne(
      { nameNormalized },
      {
        $setOnInsert: {
          name: categoryName,
          categoryName,
          nameNormalized,
          description,
          categoryImage: '',
          isActive: true,
        },
      },
      { upsert: true },
    )
  }
}

async function migrateLegacyWorkerCategories() {
  const profiles = await WorkerProfile.find({ serviceCategories: { $exists: true, $ne: [] } })
  let migrated = 0
  for (const profile of profiles) {
    const categoryIds = new Set((profile.serviceCategoryIds || []).map((id) => id.toString()))
    for (const legacyName of profile.serviceCategories) {
      const categoryName = String(legacyName).trim().replace(/\s+/g, ' ')
      if (!categoryName) continue

      const nameNormalized = normalizeText(categoryName)
      let category = await Category.findOne({ nameNormalized })
      if (!category) {
        category = await Category.create({
          categoryName,
          nameNormalized,
          description: 'Migrated from an existing worker profile. Review before activation.',
          isActive: false,
        })
      }
      categoryIds.add(category._id.toString())
    }

    profile.serviceCategoryIds = [...categoryIds]
    await profile.save()
    migrated += 1
  }
  return migrated
}

async function main() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required in server/.env')
  await mongoose.connect(process.env.MONGODB_URI)
  await migrateLegacyCategories()
  await seedDefaultCategories()
  const migratedProfiles = await migrateLegacyWorkerCategories()
  console.log(`Seeded default categories and migrated ${migratedProfiles} worker profiles.`)
  await mongoose.disconnect()
}

main().catch(async (error) => {
  console.error(error)
  if (mongoose.connection.readyState) await mongoose.disconnect()
  process.exitCode = 1
})
