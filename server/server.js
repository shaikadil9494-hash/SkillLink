require('dotenv').config()

const app = require('./app')
const connectDatabase = require('./config/db')
const PORT = process.env.PORT || 5000

async function startServer() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.startsWith('replace-')) {
    throw new Error('Set JWT_SECRET to a random secret of at least 32 characters in server/.env')
  }
  await connectDatabase()
  app.listen(PORT, () => {
    console.log(`SkillLink API listening on http://localhost:${PORT}`)
  })
}

startServer().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
