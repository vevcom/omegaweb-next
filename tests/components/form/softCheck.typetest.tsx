import { Submitter } from '@/components/Submitter/Submitter'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/lib/capabilities/makeAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { defineSoftCheck } from '@/services/softCheck'
import { z } from 'zod'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

type Place = { location?: string | null, rooms?: { seats?: number }[] }

const placeChecks = defineSoftCheck<Place>({ location: true, rooms: true }, (place, flag) => {
    if (!place.location) flag('missing', ['location'], 'Sett et sted')
    place.rooms?.forEach((room, index) => {
        if (!room.seats) flag('warning', ['rooms', index, 'seats'], 'Ingen plasser')
    })
    // @ts-expect-error A finding's path begins with a key of the input.
    flag('missing', ['locaton'], 'Feilstavet')
})

// @ts-expect-error A soft check names every key of its input.
defineSoftCheck<Place>({ location: true }, () => undefined)

const contract = defineContract('softCheckTest', {
    savePlace: {
        data: z.object({
            name: z.string(),
            location: z.string().optional(),
            rooms: z.array(z.object({ seats: z.number() })).optional(),
        }),
        authorizer: Require.nothing(),
    },
    publishPlace: {
        authorizer: Require.nothing(),
        softCheck: placeChecks,
    },
    publishWithAnotherName: {
        authorizer: Require.nothing(),
        softCheck: defineSoftCheck<{ address?: string }>({ address: true }, () => undefined),
    },
    publishWithLess: {
        authorizer: Require.nothing(),
        softCheck: defineSoftCheck<{ location?: number }>({ location: true }, () => undefined),
    },
})

defineContract('softCheckTestRefused', {
    publishPlace: {
        authorizer: Require.nothing(),
        // @ts-expect-error A schema not made by defineSoftCheck, which would refuse before the check runs.
        softCheck: z.object({ location: z.string() }).superRefine(() => undefined),
    },
})

const capabilities = defineCapabilities(contract, {
    savePlace: makeAction(defineOperation(contract.savePlace, { read: false, operation: ({ data }) => data.name })),
})

export const PlaceSubmitter = Submitter.fromCapability({
    capability: capabilities.savePlace,
    softCheck: capabilities.publishPlace,
})

export const NotCheckedSubmitter = Submitter.fromCapability({
    capability: capabilities.savePlace,
    // @ts-expect-error The capability of an entry with no soft check.
    softCheck: capabilities.savePlace,
})

export const AnotherNameSubmitter = Submitter.fromCapability({
    capability: capabilities.savePlace,
    // @ts-expect-error A soft check that reads a name the form does not have.
    softCheck: capabilities.publishWithAnotherName,
})

export const LessSubmitter = Submitter.fromCapability({
    capability: capabilities.savePlace,
    // @ts-expect-error A soft check that takes less than the form holds under a name.
    softCheck: capabilities.publishWithLess,
})

export const PlainSchemaSubmitter = Submitter.fromCapability({
    capability: capabilities.savePlace,
    // @ts-expect-error A schema not made by defineSoftCheck, given to a form beside its capability.
    softCheck: { softCheck: z.object({ location: z.string().optional() }) },
})
