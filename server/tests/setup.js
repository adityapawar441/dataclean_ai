import { randomBytes } from 'node:crypto'

process.env.JWT_SECRET = randomBytes(48).toString('base64url')
process.env.JWT_EXPIRES_IN = '7d'
process.env.CLIENT_URL = 'http://localhost:5174'
delete process.env.MONGO_URI
