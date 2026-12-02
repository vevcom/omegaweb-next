import { Form } from '@/components/Form/Declared/Form'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/services/serverAction'
import { defineCapabilities, defineContract } from '@/services/serviceContract'
import { defineOperation } from '@/services/serviceOperation'
import { z } from 'zod'

// Checked by `npx tsc --noEmit` and never run, so jest does not match its name. The
// `@ts-expect-error` lines are the test: tsc fails on any of them that stops being an error.

const contract = defineContract('contract', {
    saveSetup: {
        data: z.object({
            name: z.string(),
            tagIds: z.array(z.number()),
            variants: z.array(z.object({
                id: z.number().optional(),
                name: z.string(),
                opens: z.date(),
                quotas: z.array(z.object({ name: z.string(), places: z.number().nullish() })),
            })),
        }),
        authorizer: Require.nothing(),
    },
})

const capabilities = defineCapabilities(contract, {
    saveSetup: makeAction(defineOperation(contract.saveSetup, { operation: ({ data }) => data.name })),
})

export const {
    Submitter: SetupSubmitter,
    Field: SetupField,
    Show: SetupShow,
    List: SetupList,
    Values: SetupValues,
} = Form.Submitter({
    capability: capabilities.saveSetup,
})

export const declared = <SetupSubmitter>
    <SetupField kind="string" name="name" label="Navn" />
    <SetupList
        name="variants"
        namedBy="name"
        newRow={{ name: 'Ny', opens: new Date(), quotas: [] }}
        addText="Legg til variant"
    >
        <SetupField kind="string" name="variants.name" label="Navn på varianten" />
        <SetupField kind="date" name="variants.opens" label="Åpner" />
        <SetupList name="variants.quotas" reorderable newRow={{ name: 'Kvote' }} addText="Legg til kvote">
            <SetupField kind="string" name="variants.quotas.name" label="Navn på kvoten" />
            <SetupField kind="number" name="variants.quotas.places" label="Plasser" />
        </SetupList>
    </SetupList>
    <SetupShow field="variants.name" is="VIP"><p>VIP</p></SetupShow>
</SetupSubmitter>

/** A row's own value is read by its path with no index, and typed as the row's schema takes it. */
export const read = <SetupSubmitter>
    <SetupList name="variants">
        <SetupList name="variants.quotas">
            <SetupValues of={['variants.quotas.places', 'variants.name']}>
                {([places, name]) => {
                    const held: [number | null | undefined, string | undefined] = [places, name]
                    // @ts-expect-error A quota's places are a number, and may be left out or none.
                    const required: number = places
                    return `${held.join()}${required}`
                }}
            </SetupValues>
            {/* @ts-expect-error A name the row's schema lacks. */}
            <SetupValues of={['variants.quotas.plasser']}>{() => null}</SetupValues>
        </SetupList>
    </SetupList>
    <SetupValues of={['variants']}>{([variants = []]) => variants.map(variant => variant.name).join()}</SetupValues>
</SetupSubmitter>

export const refused = <SetupSubmitter>
    {/* @ts-expect-error A row's field whose name is not in the row's schema. */}
    <SetupField kind="string" name="variants.nmae" label="Navn" />
    {/* @ts-expect-error A list on a key that is a list of numbers, not of objects. */}
    <SetupList name="tagIds"><p /></SetupList>
    {/* @ts-expect-error A list on a key that is no list. */}
    <SetupList name="name"><p /></SetupList>
    {/* @ts-expect-error A number field on a row's key that takes a string. */}
    <SetupField kind="number" name="variants.quotas.name" label="Navn" />
    {/* @ts-expect-error A string field on a row's key that takes a date. */}
    <SetupField kind="string" name="variants.opens" label="Åpner" />
    {/* @ts-expect-error A new row the row's schema does not take. */}
    <SetupList name="variants.quotas" newRow={{ name: 3 }}><p /></SetupList>
    {/* @ts-expect-error A list named by a key of its rows that holds no words. */}
    <SetupList name="variants" namedBy="opens"><p /></SetupList>
    {/* @ts-expect-error A row's name given with an index. */}
    <SetupField kind="string" name="variants.0.name" label="Navn" />
</SetupSubmitter>

// The form holds its values by name, so a kind narrows its value before it reads it.
type IdsSpec = { writes: number[], props: Record<never, never> }

export const narrowingKind = Form.defineKind.controlled<IdsSpec>([], ({ field }) => {
    const held: unknown[] = Array.isArray(field.value) ? field.value : []
    return <p>{held.length}</p>
})

export const trustingKind = Form.defineKind.controlled<IdsSpec>([], ({ field }) => (
    // @ts-expect-error A kind that takes its value for what it writes, which nothing has checked.
    <p>{field.value.length}</p>
))
