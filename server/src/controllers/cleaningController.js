import { z } from 'zod'
import { owned } from './datasetController.js'
import { previewQuery } from '../validators/datasets.js'
import { ApiError } from '../middleware/errorHandler.js'
import { operation } from '../services/cleaning/operations.js'
import { workspace } from '../services/cleaning/workspace.js'

const pagination = previewQuery.omit({ search: true })
const revision = z.strictObject({ revision: z.number().int().nonnegative() })
const apply = revision.extend({ operation })

export function cleaning(action) {
  return async (req, res) => {
    const filters = pagination.safeParse(req.query)
    const input = action === 'preview' ? { success: true } : (action === 'apply' ? apply : revision).safeParse(req.body)
    if (!filters.success || !input.success) throw new ApiError(400, 'Invalid cleaning options or revision.')
    const source = await owned(req, 'userId originalName storageReference columnNames columnTypes rowCount columnCount processingId cleaning familyId sourceId rowIds columnIds rowOrigin')
    const data = await workspace(source, action, input.data, filters.data)
    res.status(action === 'save' ? 201 : 200).json({ success: true, data })
  }
}
