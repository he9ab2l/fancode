import { mkdtemp, rm } from 'node:fs/promises'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createFancodeServer } from './index.mjs'
import { executeRequest } from './runner.mjs'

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
  })
})
