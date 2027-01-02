import { capabilities, ProbedNoteSubmitter, ProbedSubmitter } from './boundFixtures'
import { serverFile } from './serverFile'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { Submitter } from '@/components/Submitter/Submitter'
// eslint-disable-next-line no-restricted-imports -- A test of the walk itself, which opens what the two gave.
import { isBound, walked } from '@/lib/capabilities/bound'
import { describe, expect, test } from '@jest/globals'

type StepName =
    | 'under notes'
    | 'under update'
    | 'bind implementationParams'
    | 'bind authorizerData'
    | 'bind params'
    | 'give a form'

type Step = {
    after: StepName[],
    /** What the step makes of a value, given the steps before it and the form as the file it is made in holds it. */
    make: (value: unknown, before: StepName[], form: unknown) => unknown,
    /** What it adds to what is opened. */
    opens: object,
}

const implementationParams = { ownerId: 7 }
const authorizerData = { allowed: true }
const params = { noteId: 3 }

const steps: Record<StepName, Step> = {
    'under notes': {
        after: [],
        make: value => called(ClientCapabilities.under, value, 'notes'),
        opens: {},
    },
    'under update': {
        after: ['under notes'],
        make: value => called(ClientCapabilities.under, value, 'update'),
        opens: {},
    },
    'bind implementationParams': {
        after: [],
        make: value => called(ClientCapabilities.bind, value, { implementationParams }),
        opens: { implementationParams },
    },
    'bind authorizerData': {
        after: [],
        make: (value, before) => called(ClientCapabilities.bind, value, { authorizerData: authorizerDataAfter(before) }),
        opens: { authorizerData },
    },
    'bind params': {
        after: ['under update'],
        make: value => called(ClientCapabilities.bind, value, { params }),
        opens: { params },
    },
    'give a form': {
        after: ['under update'],
        make: (value, _, form) => called(Submitter.setCapability, form, value),
        opens: { form: ProbedNoteSubmitter },
    },
}

const nothingOfTheOwner = { params: undefined, implementationParams: undefined, authorizerData: undefined }
const nothingBound = { form: undefined, ...nothingOfTheOwner }
const orders = everyOrder(Object.keys(steps).filter(isStepName)).map(order => ({ order, name: order.join(', ') }))

describe('an entry of a sub-service opens as what has been made of it so far, whichever file made each step', () => {
    test.each(orders)('$name', ({ order }) => {
        for (const { made, inClientFile } of everyWayMade(order, order.indexOf('under update') + 1)) {
            const { capability, form, owner } = opened(madeInTwoFiles(made, inClientFile))
            const opens = made.reduce((sum, step) => ({ ...sum, ...steps[step].opens }), nothingBound)

            expect(capability).toBe(capabilities.notes.update)
            expect({ made, inClientFile, form, ...owner }).toEqual({ made, inClientFile, ...opens })
        }
    })
})

const boundToPlain = { params: { id: 1 }, authorizerData }

test.each([
    { order: ['params', 'authorizerData'] as const },
    { order: ['authorizerData', 'params'] as const },
])('a submitter of a plain capability opens as itself with what is bound to it so far, $order.0 first', ({ order }) => {
    const bind = (submitter: unknown, key: keyof typeof boundToPlain) => (
        called(Submitter.bind, submitter, { [key]: boundToPlain[key] })
    )
    for (const { made, inClientFile } of everyWayMade(order, 0)) {
        const { reference, crossed } = serverFile()
        const exported = made.slice(0, inClientFile).reduce<unknown>(bind, ProbedSubmitter)
        const { capability, form, owner } = opened(crossed(
            made.slice(inClientFile).reduce<unknown>(bind, reference(exported)),
        ))

        expect(capability).toBe(capabilities.rename)
        expect(form).toBeDefined()
        expect(form).toBe(opened(ProbedSubmitter).form)
        expect(owner).toEqual(Object.fromEntries(made.map(key => [key, boundToPlain[key]])))
    }
})

describe('a value bound twice', () => {
    const { from, under } = ClientCapabilities
    const entry = under(under(from(capabilities), 'notes'), 'update')
    const twice = { params: [1, 2], implementationParams: [3, 4], authorizerData: [true, false] }
    const binds: { of: string, bind: unknown, start: unknown, key: keyof typeof twice }[] = [
        { of: 'client capabilities', bind: ClientCapabilities.bind, start: entry, key: 'params' },
        { of: 'client capabilities', bind: ClientCapabilities.bind, start: entry, key: 'implementationParams' },
        { of: 'client capabilities', bind: ClientCapabilities.bind, start: entry, key: 'authorizerData' },
        {
            of: 'a submitter',
            bind: Submitter.bind,
            start: Submitter.setCapability(ProbedNoteSubmitter, entry),
            key: 'params',
        },
    ]

    test.each(binds)('gives $of of its own each time, by $key, and is left as it was', ({ bind, start, key }) => {
        const [first, second] = twice[key].map(value => called(bind, start, { [key]: value }))

        expect([first, second, start].map(value => opened(value).owner)).toEqual([
            { ...nothingOfTheOwner, [key]: twice[key][0] },
            { ...nothingOfTheOwner, [key]: twice[key][1] },
            nothingOfTheOwner,
        ])
    })
})

/** The steps as far as they may be opened, from the fewest that may, each with every number of them in the client file. */
function everyWayMade<Name>(order: readonly Name[], fewest: number) {
    return countsBetween(fewest, order.length).flatMap(count => (
        countsBetween(0, count).map(inClientFile => ({ made: order.slice(0, count), inClientFile }))
    ))
}

/** What the browser is handed of the steps, of which the first are made in a client file and the rest in a server file. */
function madeInTwoFiles(made: StepName[], inClientFile: number) {
    const { reference, crossed } = serverFile()
    const makeWith = (form: unknown) => (value: unknown, step: StepName) => (
        steps[step].make(value, made.slice(0, made.indexOf(step)), form)
    )
    const exported = made.slice(0, inClientFile)
        .reduce<unknown>(makeWith(ProbedNoteSubmitter), ClientCapabilities.from(capabilities))
    return crossed(made.slice(inClientFile).reduce<unknown>(makeWith(reference(ProbedNoteSubmitter)), reference(exported)))
}

/** The authorizer data, grouped as the capabilities are at the place it is bound. */
function authorizerDataAfter(before: StepName[]) {
    if (before.includes('under update')) return authorizerData
    return before.includes('under notes') ? { update: authorizerData } : { notes: { update: authorizerData } }
}

/** Calls what the compiler holds to what the step before gave, which it cannot know when the order is any. */
function called(make: unknown, ...args: unknown[]): unknown {
    if (typeof make !== 'function') throw new Error('No step was given.')
    return Reflect.apply(make, undefined, args)
}

function opened(value: unknown) {
    if (!isBound(value) && !hasForm(value)) throw new Error('Neither a bound value nor a submitter was made.')
    return walked<{ capability: unknown, form: unknown, owner: object }>(value, { withForm: false })
}

function hasForm(value: unknown): value is { form: unknown } {
    return typeof value === 'object' && value !== null && 'form' in value
}

function everyOrder(left: StepName[], done: StepName[] = []): StepName[][] {
    if (left.length === 0) return [done]
    return left
        .filter(step => steps[step].after.every(before => done.includes(before)))
        .flatMap(step => everyOrder(left.filter(other => other !== step), [...done, step]))
}

function countsBetween(fewest: number, most: number) {
    return Array.from({ length: most - fewest + 1 }, (_, index) => fewest + index)
}

function isStepName(key: string): key is StepName {
    return key in steps
}
