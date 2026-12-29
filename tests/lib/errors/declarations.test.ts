import { describe, expect, test } from '@jest/globals'
import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'

describe('the errors declared in the app', () => {
    test('are of services with a name each, since the codes of two of the same name could be the same', () => {
        const declaredIn = readdirSync('src', { recursive: true, encoding: 'utf8' })
            .filter(path => /[eE]rrors\.ts$/.test(path) && !path.endsWith('defineErrors.ts'))
        const names = declaredIn.flatMap(path => (
            Array.from(readFileSync(join('src', path), 'utf8').matchAll(/defineErrors\(\s*'([^']+)'/g), ([, name]) => name)
        ))

        expect(names).toEqual(expect.arrayContaining(['common', 'database', 'serviceOperation']))
        expect(names).toHaveLength(new Set(names).size)
    })
})
