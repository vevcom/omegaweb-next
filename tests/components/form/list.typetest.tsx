import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { Require } from '@/auth/authorizer/Require'
import { makeAction } from '@/lib/capabilities/makeAction'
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
    saveSetup: makeAction(defineOperation(contract.saveSetup, { read: false, operation: ({ data }) => data.name })),
})

const setupConfig = { capability: capabilities.saveSetup }

export const DeclaredSubmitter = Submitter.fromCapability(setupConfig, ({ Field, Show, List }) => <>
    <Field kind="string" name="name" label="Navn" />
    <List
        name="variants"
        namedBy="name"
        newRow={{ name: 'Ny', opens: new Date(), quotas: [] }}
        addText="Legg til variant"
    >
        <Field kind="string" name="variants.name" label="Navn på varianten" />
        <Field kind="date" name="variants.opens" label="Åpner" />
        <List name="variants.quotas" reorderable newRow={{ name: 'Kvote' }} addText="Legg til kvote">
            <Field kind="string" name="variants.quotas.name" label="Navn på kvoten" />
            <Field kind="number" name="variants.quotas.places" label="Plasser" />
        </List>
    </List>
    <Show field="variants.name" is="VIP"><p>VIP</p></Show>
</>)

/** A row's own value is read by its path with no index, and typed as the row's schema takes it. */
export const ReadSubmitter = Submitter.fromCapability(setupConfig, ({ List, Values }) => <>
    <List name="variants">
        <List name="variants.quotas">
            <Values of={['variants.quotas.places', 'variants.name']}>
                {([places, name]) => {
                    const held: [number | null | undefined, string | undefined] = [places, name]
                    // @ts-expect-error A quota's places are a number, and may be left out or none.
                    const required: number = places
                    return `${held.join()}${required}`
                }}
            </Values>
            {/* @ts-expect-error A name the row's schema lacks. */}
            <Values of={['variants.quotas.plasser']}>{() => null}</Values>
        </List>
    </List>
    <Values of={['variants']}>{([variants = []]) => variants.map(variant => variant.name).join()}</Values>
</>)

export const RefusedSubmitter = Submitter.fromCapability(setupConfig, ({ Field, List }) => <>
    {/* @ts-expect-error A row's field whose name is not in the row's schema. */}
    <Field kind="string" name="variants.nmae" label="Navn" />
    {/* @ts-expect-error A list on a key that is a list of numbers, not of objects. */}
    <List name="tagIds"><p /></List>
    {/* @ts-expect-error A list on a key that is no list. */}
    <List name="name"><p /></List>
    {/* @ts-expect-error A number field on a row's key that takes a string. */}
    <Field kind="number" name="variants.quotas.name" label="Navn" />
    {/* @ts-expect-error A string field on a row's key that takes a date. */}
    <Field kind="string" name="variants.opens" label="Åpner" />
    {/* @ts-expect-error A new row the row's schema does not take. */}
    <List name="variants.quotas" newRow={{ name: 3 }}><p /></List>
    {/* @ts-expect-error A list named by a key of its rows that holds no words. */}
    <List name="variants" namedBy="opens"><p /></List>
    {/* @ts-expect-error A row's name given with an index. */}
    <Field kind="string" name="variants.0.name" label="Navn" />
</>)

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
