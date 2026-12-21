import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { config } from './config/env.js'
import { errorHandler, notFound } from './middleware/errorHandler.js'
import { requestLogger } from './middleware/requestLogger.js'
import healthRoutes from './routes/healthRoutes.js'
import authRoutes from './routes/authRoutes.js'
import dashboardRoutes from './routes/dashboardRoutes.js'
import datasetRoutes from './routes/datasetRoutes.js'

const app = express()

if (config.environment === 'production') app.set('trust proxy', 1)

if (config.environment === 'development') app.use(requestLogger)

app.use(helmet())
app.use(cors({ origin: [config.clientUrl], credentials: true }))
app.use(cookieParser())
app.use(express.json())

app.use('/api/health', healthRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/datasets', datasetRoutes)

app.use(notFound)
app.use(errorHandler)

export default app
