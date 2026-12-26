import { capabilities, ProbedNoteSubmitter, ProbedSubmitter, RowPaging } from './boundFixtures'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { Submitter } from '@/components/Submitter/Submitter'
import { PagingContext } from '@/contexts/paging/PagingContext'
// eslint-disable-next-line no-restricted-imports -- A test of the walk itself, which opens what the two gave.
import { isBound, walked } from '@/lib/capabilities/bound'
import { describe, expect, test } from '@jest/globals'

type HandOn = <Exported extends object>(exported: Exported) => Exported
type Shape = { name: string, opens: unknown, made: (handOn: HandOn) => unknown }

const { under, bind } = ClientCapabilities
const { update, readFrom } = capabilities.notes
const implementationParams = { ownerId: 7 }
const authorizerData = { update: { allowed: true }, readFrom: { allowed: false } }

const client = ClientCapabilities.from(capabilities)
const notes = ClientCapabilities.from(capabilities.notes)

// Each is written once, with `handOn` around what a client file exports and a server file goes on with.
const shapes: Shape[] = [
    {
        name: 'the whole, stepped down in, bound and stepped down in again',
        opens: update,
        made: handOn => under(bind(under(handOn(client), 'notes'), { implementationParams, authorizerData }), 'update'),
    },
    {
        name: 'the whole, bound at an entry',
        opens: readFrom,
        made: handOn => bind(under(under(handOn(client), 'notes'), 'readFrom'), {
            implementationParams,
            authorizerData: authorizerData.readFrom,
            params: { from: 1 },
        }),
    },
    {
        name: 'the whole, bound in stages on the way down',
        opens: update,
        made: handOn => {
            const part = bind(under(handOn(client), 'notes'), { implementationParams })
            return bind(bind(under(part, 'update'), { authorizerData: { allowed: false } }), { params: { noteId: 3 } })
        },
    },
    {
        name: 'the whole, given a form and then its values',
        opens: update,
        made: handOn => Submitter.bind(
            Submitter.setCapability(handOn(ProbedNoteSubmitter), under(under(handOn(client), 'notes'), 'update')),
            { implementationParams, authorizerData: authorizerData.update, params: { noteId: 3 } },
        ),
    },
    {
        name: 'client capabilities bound at the top as they are handed on',
        opens: readFrom,
        made: handOn => under(bind(handOn(notes), { implementationParams, authorizerData }), 'readFrom'),
    },
    {
        name: 'client capabilities bound at the top in the client file, stepped down in after',
        opens: update,
        made: handOn => under(handOn(bind(notes, { implementationParams, authorizerData })), 'update'),
    },
    {
        name: 'a submitter bound in the client file, bound further after',
        opens: capabilities.rename,
        made: handOn => Submitter.bind(
            handOn(Submitter.bind(ProbedSubmitter, { authorizerData: { allowed: true } })),
            { params: { id: 1 } },
        ),
    },
    {
        name: 'a submitter given its params in the client file, its authorizer data after',
        opens: capabilities.rename,
        made: handOn => Submitter.bind(
            handOn(Submitter.bind(ProbedSubmitter, { params: { id: 1 } })),
            { authorizerData: { allowed: true } },
        ),
    },
    {
        name: 'an entry given its params in the client file, the rest after',
        opens: readFrom,
        made: handOn => bind(handOn(bind(under(under(client, 'notes'), 'readFrom'), { params: { from: 1 } })), {
            implementationParams,
            authorizerData: authorizerData.readFrom,
        }),
    },
    {
        name: 'a part stepped down to in the client file, bound after',
        opens: update,
        made: handOn => under(bind(handOn(under(client, 'notes')), { implementationParams, authorizerData }), 'update'),
    },
    {
        name: 'a part bound in the client file, stepped down in and bound further after',
        opens: readFrom,
        made: handOn => bind(under(handOn(bind(under(client, 'notes'), { implementationParams })), 'readFrom'), {
            authorizerData: authorizerData.readFrom,
        }),
    },
    {
        name: 'a form given its capability in the client file, bound further after',
        opens: update,
        made: handOn => {
            const part = under(bind(under(client, 'notes'), { implementationParams, authorizerData }), 'update')
            return Submitter.bind(handOn(Submitter.setCapability(ProbedNoteSubmitter, part)), { params: { noteId: 3 } })
        },
    },
    {
        name: 'an entry bound in the client file, given its form after',
        opens: update,
        made: handOn => Submitter.setCapability(
            handOn(ProbedNoteSubmitter),
            handOn(under(bind(under(client, 'notes'), { implementationParams, authorizerData }), 'update')),
        ),
    },
]

describe('what a client file made and a server file made more of opens as when all of it is made in one file', () => {
    test.each(shapes)('$name', ({ opens, made }) => {
        const { reference, crossed } = serverFile()
        const inOneFile = opened(made(exported => exported))
        const carried = opened(crossed(made(reference)))

        expect(inOneFile.capability).toBe(opens)
        expect(carried.capability).toBe(inOneFile.capability)
        expect(carried.form).toBe(inOneFile.form)
        expect(carried.owner).toEqual(inOneFile.owner)
    })
})

test('a paging a client file declared and a server file bound is handed on with its authorizer data', () => {
    const { reference, crossed } = serverFile()
    const bound = crossed(PagingContext.bind(reference(RowPaging), { authorizerData: { allowed: true } }))

    expect(bound).toEqual({ paging: RowPaging, authorizerData: { allowed: true } })
})

/**
 * A server file's side: `reference` stands for an export of a client file, which cannot be read there, and `crossed`
 * gives what the browser is handed, plain data with each reference the export it is of.
 */
function serverFile() {
    const exportOf = new Map<unknown, unknown>()
    return { reference, crossed }

    function reference<Exported extends object>(exported: Exported): Exported {
        const held = new Proxy(exported, {
            has: () => false,
            get: (_, key) => {
                throw new Error(`A server file read ${String(key)} off a reference to an export of a client file.`)
            },
        })
        exportOf.set(held, exported)
        return held
    }

    function crossed(value: unknown): unknown {
        if (exportOf.has(value)) return exportOf.get(value)
        if (Array.isArray(value)) return value.map(crossed)
        if (typeof value !== 'object' || value === null) return value
        return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, crossed(inner)]))
    }
}

function opened(given: unknown) {
    if (!isBound(given)) throw new Error('No bound value was made.')
    return walked<{ capability: unknown, form: unknown, owner: unknown }>(given, { withForm: false })
}
