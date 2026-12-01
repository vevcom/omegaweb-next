import { describe, expect, test } from '@jest/globals'
import { readFileSync, readdirSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'

const servicesDir = resolve(process.cwd(), 'src/services')

describe('the names of the sub-contracts', () => {
    test('are each given to one sub-contract alone, which is all that tells two of the same entries apart', () => {
        const names = subContractNames()
        expect(names).toContain('cmsParagraph')
        expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([])
    })
})

/** The name given to each `defineSubContract` in a `contract.ts` of a service. The compiler holds it to a literal. */
function subContractNames() {
    return readdirSync(servicesDir, { recursive: true, encoding: 'utf8' })
        .filter(path => basename(path) === 'contract.ts')
        .flatMap(path => Array.from(
            readFileSync(join(servicesDir, path), 'utf8').matchAll(/defineSubContract\(\s*'([^']*)'/g),
            match => match[1],
        ))
}
