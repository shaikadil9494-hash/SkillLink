const crypto = require('crypto')
const fs = require('fs')
const multer = require('multer')
const path = require('path')

const uploadRoot = path.join(__dirname, '..', 'uploads')
const profileImageDirectory = path.join(uploadRoot, 'profile-images')
const verificationDirectory = path.join(uploadRoot, 'verification-documents')

for (const directory of [profileImageDirectory, verificationDirectory]) {
  fs.mkdirSync(directory, { recursive: true })
}

const allowedExtensions = {
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.png': ['image/png'],
  '.webp': ['image/webp'],
  '.pdf': ['application/pdf'],
}

async function hasValidFileSignature(file) {
  const handle = await fs.promises.open(file.path, 'r')
  try {
    const header = Buffer.alloc(12)
    const { bytesRead } = await handle.read(header, 0, header.length, 0)
    const bytes = header.subarray(0, bytesRead)
    const extension = path.extname(file.originalname).toLowerCase()

    if (extension === '.jpg' || extension === '.jpeg') {
      return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    }
    if (extension === '.png') {
      return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    }
    if (extension === '.webp') {
      return bytes.length >= 12 &&
        bytes.toString('ascii', 0, 4) === 'RIFF' &&
        bytes.toString('ascii', 8, 12) === 'WEBP'
    }
    if (extension === '.pdf') {
      return bytes.length >= 5 && bytes.toString('ascii', 0, 5) === '%PDF-'
    }
    return false
  } finally {
    await handle.close()
  }
}

function createFileFilter(allowed) {
  return (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase()
    if (!allowed.includes(extension) || !allowedExtensions[extension].includes(file.mimetype)) {
      const error = new Error('Unsupported file type')
      error.status = 400
      return callback(error)
    }
    callback(null, true)
  }
}

function createStorage(directory) {
  return multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, directory),
    filename: (_req, file, callback) => {
      callback(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`)
    },
  })
}

const uploadProfileImage = multer({
  storage: createStorage(profileImageDirectory),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: createFileFilter(['.jpg', '.jpeg', '.png', '.webp']),
})

const uploadVerificationDocuments = multer({
  storage: createStorage(verificationDirectory),
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  fileFilter: createFileFilter(['.jpg', '.jpeg', '.png', '.pdf']),
})

module.exports = {
  hasValidFileSignature,
  profileImageDirectory,
  uploadProfileImage,
  uploadVerificationDocuments,
  verificationDirectory,
}
