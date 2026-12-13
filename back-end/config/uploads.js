const fs = require("fs")
const path = require("path")

// uploads/ is not in git, so a fresh clone (such as the deployed server) has to create it before multer can save photos
const uploadsFolder = path.join(__dirname, "..", "uploads")
fs.mkdirSync(uploadsFolder, { recursive: true })

module.exports = { uploadsFolder }
