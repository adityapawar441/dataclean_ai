import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { MongoMemoryServer } from 'mongodb-memory-server-core'

export function startTestDatabase() {
  // Prefer an installed mongod, but never connect to the developer's running service.
  const lookup = process.platform === 'win32' ? 'where.exe' : 'which'
  const found = spawnSync(lookup, ['mongod'], { encoding: 'utf8' })
  const systemBinary = process.env.MONGOMS_SYSTEM_BINARY || found.stdout?.split(/\r?\n/)[0]
  const binary = {
    downloadDir: process.env.MONGOMS_DOWNLOAD_DIR || fileURLToPath(new URL('../../.cache/mongodb-binaries', import.meta.url)),
  }
  if (systemBinary) {
    binary.systemBinary = systemBinary
    const info = spawnSync(systemBinary, ['--version'], { encoding: 'utf8' })
    if (info.error) throw new Error('Could not start the test MongoDB binary: ' + systemBinary, { cause: info.error })
    const version = info.stdout?.match(/db version v([\d.]+)/)?.[1]
    if (version) binary.version = version
  }
  return MongoMemoryServer.create({ binary, instance: { dbName: 'dataclean_test' } })
}
