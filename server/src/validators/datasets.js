import { z } from 'zod'

const pagination = {
  page: z.string().regex(/^[1-9]\d{0,6}$/).transform(Number).default(1),
  search: z.string().trim().max(255).default(''),
}

export const listQuery = z.strictObject({
  ...pagination,
  status: z.enum(['uploaded', 'analyzed', 'cleaned', 'processing', 'failed']).optional(),
  sort: z.enum(['uploadedAt', 'fileSize']).default('uploadedAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
})

export const previewQuery = z.strictObject({
  ...pagination,
  limit: z.enum(['10', '25', '50']).transform(Number).default(10),
})
