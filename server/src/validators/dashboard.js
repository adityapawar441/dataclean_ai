import { z } from 'zod'
import { ApiError } from '../middleware/errorHandler.js'

export const rangeQuery = z.strictObject({
  range: z.enum(['7d', '30d', '90d', 'all']).default('all'),
})

export const recentQuery = rangeQuery.extend({
  page: z.string().regex(/^[1-9]\d{0,6}$/).transform(Number).default(1),
  search: z.string().trim().max(255).default(''),
  sort: z.enum(['createdAt', 'originalName', 'fileSize', 'rowCount', 'columnCount', 'qualityScore', 'status']).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
})

export function query(schema, message = 'Invalid dashboard filters.') {
  return (req, res, next) => {
    const result = schema.safeParse(req.query)
    if (!result.success) throw new ApiError(400, message)
    req.filters = result.data
    next()
  }
}
