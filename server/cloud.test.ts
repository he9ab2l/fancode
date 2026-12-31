import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { request as httpRequest } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
// @ts-expect-error ESM server modules are plain JS
import { createFancodeServer } from './index.mjs'
// @ts-expect-error ESM server modules are plain JS
import { executeRequest } from './runner.mjs'
// @ts-expect-error ESM server modules are plain JS
import { createWorkspaceStorage } from './storage.mjs'

function rawHttpGet(
  urlStr: string,
  headers: Record<string, string> = {},
): Promise<{ statusCode: number; headers: Record<string, string | string[] | undefined>; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const req = httpRequest(urlStr, { method: 'GET', headers }, (res) => {
      const chunks: Buffer[] = []
      res.on('data', (chunk: Buffer) => chunks.push(chunk))
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode ?? 0,
          headers: res.headers,
          body: Buffer.concat(chunks),
        })
      })
    })
    req.on('error', reject)
    req.end()
  })
}

describe('Cloud IDE multi-language runner & workspace sync API', () => {
  let dataDir: string
  let server: ReturnType<typeof createFancodeServer>
  let baseUrl: string
  const token = 'test-cloud-token-98765'

  beforeAll(async () => {
    dataDir = await mkdtemp(join(tmpdir(), 'fancode-cloud-test-'))
    server = createFancodeServer({
      apiToken: token,
      allowedOrigins: ['https://code.fan666.tech'],
      allowedHosts: ['code.fan666.tech'],
      dataDir,
    })
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo
        baseUrl = `http://127.0.0.1:${addr.port}`
        resolve()
      })
    })
  })

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()))
    await rm(dataDir, { recursive: true, force: true })
  })

  it('runs JavaScript and scrubs sensitive server environment variables from user subprocesses', async () => {
    process.env.FANCODE_SECRET_CANARY = 'do-not-leak-me'
    try {
      const res = await executeRequest({
        language: 'javascript',
        entryFile: 'check.mjs',
        code: `
          import fs from 'node:fs'
          const input = fs.readFileSync(0, 'utf8').trim()
          const leaked = process.env.FANCODE_SECRET_CANARY || 'SCRUBBED'
          console.log(input + ':' + leaked)
        `,
        cases: [{ id: 'c1', name: 't1', input: 'hello', expect: 'hello:SCRUBBED' }],
      })
      expect(res.compileOk).toBe(true)
      expect(res.passed).toBe(1)
      expect(res.caseResults[0].actual).toBe('hello:SCRUBBED')
    } finally {
      delete process.env.FANCODE_SECRET_CANARY
    }
  })

  it('runs Python test cases cleanly when python3 is installed', async () => {
    const res = await executeRequest({
      language: 'python',
      entryFile: 'sol.py',
      code: 'a, b = map(int, input().split())\nprint(a + b)\n',
      cases: [{ id: 'c1', name: 'sum', input: '19 23', expect: '42' }],
    })
    expect(res.compileOk).toBe(true)
    expect(res.passed).toBe(1)
  })

  it('persists and loads workspace snapshots via PUT/GET /api/workspace with Bearer auth', async () => {
    const unauth = await fetch(`${baseUrl}/api/workspace`)
    expect(unauth.status).toBe(401)

    const initial = await fetch(`${baseUrl}/api/workspace`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(initial.status).toBe(200)
    const initJson = (await initial.json()) as { snapshot: unknown }
    expect(initJson.snapshot).toBeNull()

    const saveRes = await fetch(`${baseUrl}/api/workspace`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        snapshot: { version: 3, folders: ['demo'], files: [], problems: [] },
      }),
    })
    expect(saveRes.status).toBe(200)

    const loadRes = await fetch(`${baseUrl}/api/workspace`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(loadRes.status).toBe(200)
    const loadJson = (await loadRes.json()) as { snapshot: { version: number; folders: string[] } }
    expect(loadJson.snapshot.version).toBe(3)
    expect(loadJson.snapshot.folders).toEqual(['demo'])

    // 20 concurrent PUT saves must all succeed without temp-file race or corruption
    const concurrentSaves = await Promise.all(
      Array.from({ length: 20 }, (_, idx) =>
        fetch(`${baseUrl}/api/workspace`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            snapshot: { version: 3, folders: [`batch-${idx}`], files: [], problems: [] },
          }),
        }),
      ),
    )
    expect(concurrentSaves.every((r) => r.status === 200)).toBe(true)
    const afterConcurrent = await fetch(`${baseUrl}/api/workspace`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(afterConcurrent.status).toBe(200)
    const afterJson = (await afterConcurrent.json()) as { snapshot: { version: number; folders: string[] } }
    expect(afterJson.snapshot.version).toBe(3)
    expect(afterJson.snapshot.folders[0]).toMatch(/^batch-\d+$/)

    // On-disk workspace.json should match the response envelope directly
    const rawOnDisk = JSON.parse(await readFile(join(dataDir, 'workspace.json'), 'utf8')) as {
      ok: boolean
      updatedAt: string
      snapshot: { version: number }
    }
    expect(rawOnDisk.ok).toBe(true)
    expect(typeof rawOnDisk.updatedAt).toBe('string')
    expect(rawOnDisk.snapshot.version).toBe(3)
  })

  it('streams gzipped workspace responses when accepted and raw bytes otherwise, with weak ETag', async () => {
    const repeatedContent = 'const x = "fancode-gzip-test";\n'.repeat(2000)
    const putRes = await fetch(`${baseUrl}/api/workspace`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        snapshot: {
          version: 3,
          folders: ['gzip-demo'],
          files: [{ id: 'f1', name: 'main.ts', content: repeatedContent }],
          problems: [],
        },
      }),
    })
    expect(putRes.status).toBe(200)
    expect(putRes.headers.get('cache-control')).toBe('no-store')

    // 1. Gzip negotiated
    const gzipped = await rawHttpGet(`${baseUrl}/api/workspace`, {
      Authorization: `Bearer ${token}`,
      'Accept-Encoding': 'gzip, deflate',
      Origin: 'https://code.fan666.tech',
    })
    expect(gzipped.statusCode).toBe(200)
    expect(gzipped.headers['content-encoding']).toBe('gzip')
    expect(gzipped.headers['cache-control']).toBe('private, no-cache')
    expect(gzipped.headers.vary).toBe('Origin, Accept-Encoding')
    expect(gzipped.headers['access-control-expose-headers']).toBe('ETag')
    expect(gzipped.headers['access-control-allow-headers']).toContain('If-None-Match')
    const etag = String(gzipped.headers.etag || '')
    expect(etag).toMatch(/^W\/"\d+-\d+(\.\d+)?"$/)

    const decompressed = JSON.parse(gunzipSync(gzipped.body).toString('utf8')) as {
      ok: boolean
      updatedAt: string
      snapshot: { version: number; folders: string[] }
    }
    expect(decompressed.ok).toBe(true)
    expect(typeof decompressed.updatedAt).toBe('string')
    expect(decompressed.snapshot.folders).toEqual(['gzip-demo'])

    // 2. Uncompressed when gzip is not accepted or q=0
    const raw = await rawHttpGet(`${baseUrl}/api/workspace`, {
      Authorization: `Bearer ${token}`,
      'Accept-Encoding': 'gzip;q=0, identity',
    })
    expect(raw.statusCode).toBe(200)
    expect(raw.headers['content-encoding']).toBeUndefined()
    expect(raw.headers.etag).toBe(etag)
    expect(gzipped.body.byteLength).toBeLessThan(raw.body.byteLength * 0.2)
    const rawParsed = JSON.parse(raw.body.toString('utf8')) as { ok: boolean; snapshot: { folders: string[] } }
    expect(rawParsed.ok).toBe(true)
    expect(rawParsed.snapshot.folders).toEqual(['gzip-demo'])

    // 3. Subsequent PUT changes weak ETag on next GET
    const putRes2 = await fetch(`${baseUrl}/api/workspace`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        snapshot: { version: 3, folders: ['gzip-demo-v2'], files: [], problems: [] },
      }),
    })
    expect(putRes2.status).toBe(200)

    const afterPut = await rawHttpGet(`${baseUrl}/api/workspace`, {
      Authorization: `Bearer ${token}`,
      'Accept-Encoding': 'gzip',
      'If-None-Match': etag,
    })
    expect(afterPut.statusCode).toBe(200)
    expect(afterPut.headers.etag).not.toBe(etag)
  })

  it('returns 304 Not Modified without opening a file read stream when If-None-Match matches', async () => {
    const isolatedDir = await mkdtemp(join(tmpdir(), 'fancode-etag-304-'))
    const storage = createWorkspaceStorage(isolatedDir)
    const openSpy = vi.spyOn(storage, 'openEnvelopeStream')
    const isolatedServer = createFancodeServer({
      apiToken: token,
      allowedOrigins: ['https://code.fan666.tech'],
      storage,
    })
    await new Promise<void>((resolve) => isolatedServer.listen(0, '127.0.0.1', () => resolve()))
    const addr = isolatedServer.address() as AddressInfo
    const isolatedUrl = `http://127.0.0.1:${addr.port}`

    try {
      await storage.save({ version: 3, folders: ['cached'], files: [], problems: [] })

      const first = await rawHttpGet(`${isolatedUrl}/api/workspace`, {
        Authorization: `Bearer ${token}`,
        'Accept-Encoding': 'gzip',
      })
      expect(first.statusCode).toBe(200)
      expect(openSpy).toHaveBeenCalledTimes(1)
      const etag = String(first.headers.etag || '')
      expect(etag).toMatch(/^W\/"/)

      // Matching If-None-Match must return 304 with empty body and zero read stream opens
      const cached = await rawHttpGet(`${isolatedUrl}/api/workspace`, {
        Authorization: `Bearer ${token}`,
        'Accept-Encoding': 'gzip',
        'If-None-Match': etag,
        Origin: 'https://code.fan666.tech',
      })
      expect(cached.statusCode).toBe(304)
      expect(cached.body.byteLength).toBe(0)
      expect(cached.headers.etag).toBe(etag)
      expect(cached.headers['cache-control']).toBe('private, no-cache')
      expect(cached.headers.vary).toBe('Origin, Accept-Encoding')
      expect(openSpy).toHaveBeenCalledTimes(1)
    } finally {
      await new Promise<void>((resolve) => isolatedServer.close(() => resolve()))
      await rm(isolatedDir, { recursive: true, force: true })
    }
  })

  it('falls back cleanly for legacy workspace.json files lacking top-level ok:true', async () => {
    const legacyDir = await mkdtemp(join(tmpdir(), 'fancode-legacy-ws-'))
    const legacyServer = createFancodeServer({
      apiToken: token,
      dataDir: legacyDir,
    })
    await new Promise<void>((resolve) => legacyServer.listen(0, '127.0.0.1', () => resolve()))
    const addr = legacyServer.address() as AddressInfo
    const legacyUrl = `http://127.0.0.1:${addr.port}`

    try {
      const legacyRecord = {
        updatedAt: '2025-06-01T12:00:00.000Z',
        snapshot: { version: 3, folders: ['legacy-folder'], files: [], problems: [] },
      }
      await writeFile(join(legacyDir, 'workspace.json'), JSON.stringify(legacyRecord), 'utf8')

      const res = await rawHttpGet(`${legacyUrl}/api/workspace`, {
        Authorization: `Bearer ${token}`,
        'Accept-Encoding': 'gzip',
      })
      expect(res.statusCode).toBe(200)
      expect(res.headers['content-encoding']).toBe('gzip')
      expect(String(res.headers.etag || '')).toMatch(/^W\/"/)
      const body = JSON.parse(gunzipSync(res.body).toString('utf8')) as {
        ok: boolean
        updatedAt: string
        snapshot: { version: number; folders: string[] }
      }
      expect(body).toEqual({
        ok: true,
        updatedAt: '2025-06-01T12:00:00.000Z',
        snapshot: { version: 3, folders: ['legacy-folder'], files: [], problems: [] },
      })
    } finally {
      await new Promise<void>((resolve) => legacyServer.close(() => resolve()))
      await rm(legacyDir, { recursive: true, force: true })
    }
  })

  it('exposes CORS headers for If-None-Match/ETag and keeps Cache-Control: no-store on non-workspace endpoints', async () => {
    const preflight = await fetch(`${baseUrl}/api/workspace`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://code.fan666.tech' },
    })
    expect(preflight.status).toBe(204)
    expect(preflight.headers.get('access-control-allow-headers')).toContain('If-None-Match')
    expect(preflight.headers.get('access-control-expose-headers')).toBe('ETag')
    expect(preflight.headers.get('vary')).toBe('Origin, Accept-Encoding')

    const health = await fetch(`${baseUrl}/api/health`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(health.status).toBe(200)
    expect(health.headers.get('cache-control')).toBe('no-store')

    const unauth = await fetch(`${baseUrl}/api/workspace`)
    expect(unauth.status).toBe(401)
    expect(unauth.headers.get('cache-control')).toBe('no-store')
  })
})
