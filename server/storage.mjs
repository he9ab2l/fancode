import { randomBytes } from 'node:crypto'
import { mkdir, open, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { Readable } from 'node:stream'

const DEFAULT_DATA_DIR = process.env.FANCODE_DATA_DIR || join(process.cwd(), '.fancode-data')
const ENVELOPE_PREFIX_RE = /^\{\s*"ok"\s*:\s*true\s*,/
const ENVELOPE_PROBE_BYTES = 32

export function buildWeakEtag(info) {
  return `W/"${info.size}-${info.mtimeMs}"`
}

export function createWorkspaceStorage(dataDir = DEFAULT_DATA_DIR) {
  const filePath = join(dataDir, 'workspace.json')
  let writeQueue = Promise.resolve()

  return {
    filePath,

    async getMetadata() {
      try {
        const info = await stat(filePath)
        return {
          size: info.size,
          mtimeMs: info.mtimeMs,
          etag: buildWeakEtag(info),
        }
      } catch (err) {
        if (err && err.code === 'ENOENT') return null
        throw err
      }
    },

    async openEnvelopeStream() {
      let fh = null
      try {
        fh = await open(filePath, 'r')
      } catch (err) {
        if (err && err.code === 'ENOENT') return null
        throw err
      }

      try {
        const info = await fh.stat()
        const etag = buildWeakEtag(info)
        const probe = Buffer.alloc(ENVELOPE_PROBE_BYTES)
        const { bytesRead } = await fh.read(probe, 0, ENVELOPE_PROBE_BYTES, 0)
        const prefix = probe.subarray(0, bytesRead).toString('utf8').trimStart()

        if (ENVELOPE_PREFIX_RE.test(prefix)) {
          const stream = fh.createReadStream({ start: 0, autoClose: true })
          fh = null
          return {
            kind: 'stream',
            stream,
            size: info.size,
            mtimeMs: info.mtimeMs,
            etag,
          }
        }

        // Legacy workspace.json without top-level "ok": true — fall back once to parse and wrap
        await fh.close()
        fh = null
        const raw = await readFile(filePath, 'utf8')
        const parsed = JSON.parse(raw)
        const envelope =
          parsed && typeof parsed === 'object' && parsed.snapshot
            ? { ok: true, updatedAt: parsed.updatedAt ?? null, snapshot: parsed.snapshot }
            : { ok: true, updatedAt: null, snapshot: null }
        const buf = Buffer.from(JSON.stringify(envelope), 'utf8')
        return {
          kind: 'legacy',
          stream: Readable.from([buf]),
          size: buf.byteLength,
          mtimeMs: info.mtimeMs,
          etag,
        }
      } catch (err) {
        if (fh) {
          await fh.close().catch(() => {})
        }
        if (err && err.code === 'ENOENT') return null
        throw err
      }
    },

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
        const record = { ok: true, updatedAt, snapshot }
        await mkdir(dirname(filePath), { recursive: true })
        const tmpPath = `${filePath}.tmp.${process.pid}.${randomBytes(8).toString('hex')}`
        try {
          await writeFile(tmpPath, JSON.stringify(record), 'utf8')
          await rename(tmpPath, filePath)
        } catch (err) {
          await unlink(tmpPath).catch(() => {})
          throw err
        }
        const info = await stat(filePath)
        return { updatedAt, etag: buildWeakEtag(info) }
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
