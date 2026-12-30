import { ownerNoteCapabilities } from './boundFixtures'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
// eslint-disable-next-line no-restricted-imports -- A test of the walk itself, which opens what was bound.
import { walked } from '@/lib/capabilities/bound'
import { expect, test } from '@jest/globals'

const boundInClientFile = {
    params: { from: 1 },
    implementationParams: { ownerId: 7 },
    authorizerData: { allowed: true },
}

test.each([
    'params',
    'implementationParams',
    'authorizerData',
])('%s a client file bound stand when a server file binds them as undefined', key => {
    const inClientFile = ClientCapabilities.bind(
        ClientCapabilities.under(ClientCapabilities.from(ownerNoteCapabilities), 'readFrom'),
        boundInClientFile,
    )
    // @ts-expect-error The types bind each value once.
    const inServerFile = ClientCapabilities.bind(referenceTo(inClientFile), { [key]: undefined })
    const inBrowser = { ...inServerFile, of: inClientFile }

    expect(walked<{ owner: unknown }>(inBrowser, { withForm: false }).owner).toEqual(boundInClientFile)
})

/** What a server file holds of an export of a client file, which does not say that it is a bound value. */
function referenceTo<Exported extends object>(exported: Exported): Exported {
    return new Proxy(exported, { has: () => false })
}
