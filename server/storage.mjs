import { randomBytes } from 'node:crypto'
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const DEFAULT_DATA_DIR = process.env.FANCODE_DATA_DIR || join(process.cwd(), '.fancode-data')

export function createWorkspaceStorage(dataDir = DEFAULT_DATA_DIR) {
  const filePath = join(dataDir, 'workspace.json')
  let writeQueue = Promise.resolve()

  return {
    filePath,

    async load() {
      try {
        const raw = await readFile(filePath, 'utf8')
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed === 'object' && parsed.snapshot) {
          return parsed
        }
        return null
      } catch (err) {
        if (err && err.code === 'ENOENT') return null
        throw err
      }
    },

    async save(snapshot) {
      if (!snapshot || typeof snapshot !== 'object' || snapshot.version !== 3) {
        throw Object.assign(new Error('无效的工作区快照格式（需要 version: 3）'), { statusCode: 400 })
      }

      const task = writeQueue.then(async () => {
        const updatedAt = new Date().toISOString()
        const record = { updatedAt, snapshot }
        await mkdir(dirname(filePath), { recursive: true })
        const tmpPath = `${filePath}.tmp.${process.pid}.${randomBytes(8).toString('hex')}`
        try {
          await writeFile(tmpPath, JSON.stringify(record), 'utf8')
          await rename(tmpPath, filePath)
        } catch (err) {
          await unlink(tmpPath).catch(() => {})
          throw err
        }
        return { updatedAt }
      })

      // Keep queue chain alive even if one write rejects
      writeQueue = task.then(
        () => undefined,
        () => undefined,
      )
      return task
    },
  }
}
