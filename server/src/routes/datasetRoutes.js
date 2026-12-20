import { Router } from 'express'
import * as library from '../controllers/libraryController.js'
import { cleaning } from '../controllers/cleaningController.js'
import { ensureScores } from '../services/analysis/backfill.js'
import * as analysis from '../controllers/analysisController.js'
import { authGuard, requireAuth } from '../middleware/auth.js'
import { uploadLimit, receiveCsv } from '../middleware/upload.js'
import { query } from '../validators/dashboard.js'
import { listQuery, previewQuery } from '../validators/datasets.js'
import { upload, list, preview, details, destroy, limits } from '../controllers/datasetController.js'

const router = Router()
const validate = schema => query(schema, 'Invalid analysis parameters.')
router.use(authGuard, requireAuth)
router.get('/limits', limits)
router.post('/upload', uploadLimit, receiveCsv, upload)
router.get('/reports', library.listing(true))
router.get('/reports/:id', library.pdf)
router.delete('/reports/:id', library.deleteReport)
router.get('/:id/export.csv', library.csv)
router.get('/:id/preview', query(previewQuery, 'Invalid preview filters.'), preview)
router.get('/:id/cleaning/preview', cleaning('preview'))
router.get('/:id/issues', validate(analysis.issuesQuery), analysis.issues)
router.use(ensureScores)
router.get('/history', library.listing(false))
router.post('/reports', library.createReport)
router.get('/:id/history', library.history)
router.delete('/:id/history/:run', library.deleteRun)
router.post('/:id/restore', library.restore)
router.get('/:id/compare', library.comparison)
router.get('/:id/analysis.json', library.json)
router.get('/', query(listQuery, 'Invalid dataset filters.'), list)
router.get('/:id', details)
for (const action of ['apply', 'undo', 'redo', 'reset', 'save']) {
  router.post('/:id/cleaning/' + action, cleaning(action))
}
router.post('/:id/analyze', validate(analysis.noQuery), analysis.runAnalysis)
router.get('/:id/analysis', validate(analysis.noQuery), analysis.summary)
router.get('/:id/columns', validate(analysis.columnsQuery), analysis.columns)
router.delete('/:id', destroy)

export default router
