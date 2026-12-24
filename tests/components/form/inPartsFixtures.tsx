'use client'
import { Submitter } from '@/components/Submitter/Submitter'
import { Require } from '@/auth/authorizer/Require'
import { appHref } from '@/lib/sites/href'
import { Smorekopp } from '@/services/error'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'

/** What the server was given, call by call, and the names it refuses an upload of, as a file that is no image. */
export const server: { calls: { names: string[], credit: string }[], refuses: string[] } = { calls: [], refuses: [] }

const contract = defineContract('inParts', {
    upload: {
        data: z.object({
            names: z.array(z.string()).min(1, 'Velg minst én').max(2, 'Høyst to av gangen'),
            credit: z.string(),
        }),
        authorizer: Require.nothing(),
    },
})

const capabilities = defineCapabilities(contract, {
    upload: makeAction(defineOperation(contract.upload, {
        read: false,
        operation: ({ data }) => {
            server.calls.push(data)
            const refused = data.names.findIndex(name => server.refuses.includes(name))
            if (refused >= 0) throw new Smorekopp('BAD DATA', [{ path: ['names', refused], message: 'Ikke et bilde' }])
            return server.calls.length
        },
    })),
})

/** Sends the names two at a time, and goes to the page of the count of calls the last one gave. */
export const UploadSubmitter = Submitter.fromCapability({
    capability: capabilities.upload,
    inParts: { name: 'names', partsOf: pairs },
    navigateOnSuccess: (_, under: string, calls) => appHref(`${under}/${calls}`),
})

export function pairs<Item>(list: Item[]) {
    return list.flatMap((_, index) => (index % 2 === 0 ? [list.slice(index, index + 2)] : []))
}
