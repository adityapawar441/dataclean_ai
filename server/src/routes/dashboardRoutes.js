import { Router } from 'express'
import { ensureScores } from '../services/analysis/backfill.js'
import { authGuard, requireAuth } from '../middleware/auth.js'
import { query, rangeQuery, recentQuery } from '../validators/dashboard.js'
import { getSummary, getTrend, getIssues, getRecent } from '../controllers/dashboardController.js'

const router = Router()
router.use(authGuard, requireAuth, ensureScores)
router.get('/summary', query(rangeQuery), getSummary)
router.get('/quality-trend', query(rangeQuery), getTrend)
router.get('/issues', query(rangeQuery), getIssues)
router.get('/recent-datasets', query(recentQuery), getRecent)

export default router
