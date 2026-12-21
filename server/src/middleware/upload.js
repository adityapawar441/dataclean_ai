import { randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs'
import multer from 'multer'
import { rateLimit } from 'express-rate-limit'
import { CsvError, validateCsvFilename } from '../../../shared/csv.mjs'
import { config } from '../config/env.js'
import { ApiError } from './errorHandler.js'

export const uploadLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  keyGenerator: req => req.user.id,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Upload limit reached. Please retry in 15 minutes.' },
})

const receive = multer({
  storage: multer.diskStorage({
    destination(req, file, done) {
      mkdir(config.storageDir, { recursive: true, mode: 0o700 }, error => done(error, config.storageDir))
    },
    filename(req, file, done) { done(null, randomUUID()) },
  }),
  defParamCharset: 'utf8',
  preservePath: true,
  limits: { files: 1, fields: 0, parts: 1, fileSize: config.csv.maxFileSizeMB * 1024 ** 2 },
  fileFilter(req, file, done) {
    try {
      validateCsvFilename(file.originalname)
    } catch (error) {
      return done(error)
    }
    done(null, true)
  },
}).single('file')

export function receiveCsv(req, res, next) {
  receive(req, res, error => {
    if (error?.code === 'LIMIT_FILE_SIZE') {
      return next(new ApiError(413, `The CSV exceeds the ${config.csv.maxFileSizeMB} MB file limit.`))
    }
    if (error instanceof CsvError) return next(error)
    if (error?.code && !(error instanceof multer.MulterError)) return next(error)
    if (error || !req.file) return next(new ApiError(400, 'Send exactly one CSV in the file field.'))
    next()
  })
}
