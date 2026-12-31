import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const DEFAULT_DATA_DIR = process.env.FANCODE_DATA_DIR || join(process.cwd(), '.fancode-data')

export function createWorkspaceStorage(dataDir = DEFAULT_DATA_DIR) {
  const filePath = join(dataDir, 'workspace.json')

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
      const updatedAt = new Date().toISOString()
      const record = { updatedAt, snapshot }
      await mkdir(dirname(filePath), { recursive: true })
      const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`
      await writeFile(tmpPath, JSON.stringify(record), 'utf8')
      await rename(tmpPath, filePath)
      return { updatedAt }
    },
  }
}
