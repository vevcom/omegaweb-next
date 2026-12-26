import { describe, expect, test } from '@jest/globals'
import { readFileSync, readdirSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'

const servicesDir = resolve(process.cwd(), 'src/services')

describe('the names of the contracts', () => {
    test('are each given to one contract alone, which is all that tells two of the same entries apart', async () => {
        const contracts = await everyContract()
        const names = contracts.map(({ name }) => name)

        expect(names).toContain('omegaquotes')
        expect(contracts.map(({ path }) => path).sort()).toEqual(contractFiles().flatMap(({ path, calls }) =>
            Array.from({ length: calls }, () => path)).sort())
        expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([])
    })

    test('and those of the sub-contracts are all apart and hold no dot, so no two entries have one name', () => {
        const names = readdirSync(servicesDir, { recursive: true, encoding: 'utf8' })
            .filter(path => basename(path) === 'contract.ts')
            .flatMap(path => Array.from(
                readFileSync(join(servicesDir, path), 'utf8').matchAll(/\bdefine(?:Sub)?Contract\(\s*'([^']*)'/g),
                ([, name]) => name,
            ))

        expect(names).toEqual(expect.arrayContaining(['omegaquotes', 'cmsImage']))
        expect(names.filter((name, index) => names.indexOf(name) !== index || name.includes('.'))).toEqual([])
    })
})

/** Each contract a `contract.ts` of a service exports, by the name its entries hold. */
async function everyContract() {
    const modules = await Promise.all(contractFiles().map(async ({ path }) => {
        const exported: unknown = await import(join(servicesDir, path))
        return { path, exports: typeof exported === 'object' && exported !== null ? Object.values(exported) : [] }
    }))
    return modules.flatMap(({ path, exports }) => exports.flatMap(value => {
        const name = contractNameOf(value)
        return name === undefined ? [] : [{ path, name }]
    }))
}

/** The `contract.ts` files that call `defineContract`, with how many times, not counting what a comment says. */
function contractFiles() {
    return readdirSync(servicesDir, { recursive: true, encoding: 'utf8' })
        .filter(path => basename(path) === 'contract.ts')
        .map(path => ({ path, calls: callsOf(readFileSync(join(servicesDir, path), 'utf8')) }))
        .filter(({ calls }) => calls > 0)
}

function callsOf(source: string) {
    return source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '').split('defineContract(').length - 1
}

/** The name of a contract, which every entry holds before its key, or nothing for what is no contract. */
function contractNameOf(value: unknown): string | undefined {
    if (typeof value !== 'object' || value === null || isSubContract(value)) return undefined
    const names = Object.entries(value).map(([key, entryOrGroup]) => nameBeforeKey(key, entryOrGroup))
    const [name] = names
    return names.every(other => other === name) ? name : undefined
}

function nameBeforeKey(key: string, entryOrGroup: unknown): string | undefined {
    if (typeof entryOrGroup !== 'object' || entryOrGroup === null) return undefined
    if (!('authorizer' in entryOrGroup)) {
        const groupName = contractNameOf(entryOrGroup)
        return groupName?.endsWith(`.${key}`) ? groupName.slice(0, -key.length - 1) : undefined
    }
    if (!('name' in entryOrGroup) || typeof entryOrGroup.name !== 'string') return undefined
    return entryOrGroup.name.endsWith(`.${key}`) ? entryOrGroup.name.slice(0, -key.length - 1) : undefined
}

/** A sub-contract has an implement of its own, where a contract may have an entry named so. */
function isSubContract(value: object) {
    return 'implement' in value && typeof value.implement === 'function'
}
