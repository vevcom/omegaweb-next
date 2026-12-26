import { buildId } from '@/lib/buildId'
import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

const cwd = process.cwd()
let app: string

beforeEach(() => {
    app = mkdtempSync(join(tmpdir(), 'build-id-'))
    mkdirSync(join(app, '.next'))
    writeFileSync(join(app, '.next', 'BUILD_ID'), 'an-id\n')
    process.chdir(app)
})

afterEach(() => {
    process.chdir(cwd)
    rmSync(app, { recursive: true })
    jest.restoreAllMocks()
})

test.each([
    ['production', 'an-id'],
    ['development', 'development'],
] as const)('a process in %s runs the build %s, with a build left in the folder', (mode, id) => {
    jest.replaceProperty(process, 'env', { ...process.env, NODE_ENV: mode })

    expect(buildId()).toBe(id)
})
