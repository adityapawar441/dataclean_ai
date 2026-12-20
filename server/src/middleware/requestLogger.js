export function requestLogger(req, res, next) {
  const start = Date.now()
  const { method, path } = req
  res.on('finish', () => {
    console.log(`${method} ${path} ${res.statusCode} (${Date.now() - start}ms)`)
  })
  next()
}
