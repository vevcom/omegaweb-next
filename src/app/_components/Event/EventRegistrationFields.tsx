'use client'
import AdminSection from './AdminSection'
import { eventQuotaVisibility } from './eventVisibility'
import EventQuotaBar from './EventQuotaBar'
import EventSlotScheduleFields from './EventSlotScheduleFields'
import { hasRegistrants, shapeOf } from './EventSetupKinds'
import { firstVariantSetup, slotsStartOf } from '@/services/events/firstSetup'
import {
    newQuotaSetup,
    newVariantSetup,
    placesFromSlots,
    slotsOfSetup,
    slotsToPlaceIn,
} from '@/services/events/setupDraft'
import { placesOf } from '@/services/events/quotas/placesOf'
import { slotsInWords } from '@/services/events/slots/display'
import { Form } from '@/components/Form/Form'
import Button from '@/components/UI/Button'
import { listInWords } from '@/lib/listInWords'
import { useLayoutEffect, useState } from 'react'
import type { RegistrationCounts } from './EventSetupKinds'
import type { EventSetupBody } from './EventSetupSubmitters'
import type { QuotaSetup, SavedSlots, VariantSetup } from '@/services/events/setupDraft'

const flowStepClassName = 'm-0 py-1 pl-3 text-s text-base-content/80'

/**
 * Where the variants and quotas of an event are edited. Nothing here is saved until the form is,
 * so the cards at the top only change what the form will send.
 */
export default function EventRegistrationFields({ members, props: { event, slotBoards, askBeforeSave } }: EventSetupBody) {
    const { Field, List, Values } = members
    const counts = registrationCountsOf(event.variants)
    const savedSlots = Object.fromEntries(event.variants.flatMap(({ id, slotSchedule }) => (
        slotBoards[id] ? [[id, { schedule: slotSchedule, board: slotBoards[id] }]] : []
    )))

    return <Values of={['variants', 'eventStart', 'eventEnd']}>{([
        variants = [],
        eventStart = event.eventStart,
        eventEnd = event.eventEnd,
    ]) => {
        const shape = shapeOf(variants)
        const formTime = { eventStart, eventEnd }

        return <div className="flex flex-col gap-4 min-w-0 pb-4">
            <AskToRemove variants={variants} askBeforeSave={askBeforeSave} />
            <Field
                kind="registrationShape"
                name="variants"
                label="Påmelding"
                eventStart={eventStart}
                counts={counts}
                firstVariant={firstVariantSetup(event.kind, formTime)}
            />

            {shape === 'NONE' && <p className="m-0 text-base-content/80">Arrangementet vises uten påmelding.</p>}

            <List
                name="variants"
                namedBy="name"
                className="flex flex-col gap-4"
                addText={variants.length > 1 ? 'Legg til variant' : undefined}
                newRow={newVariantSetup(`Variant ${variants.length + 1}`, eventStart, variants.at(0))}
            >
                <VariantRegistration
                    members={members}
                    counts={counts}
                    savedSlots={savedSlots}
                    suggestedSlotsStart={slotsStartOf(formTime)}
                    quotasAdded={shape === 'QUOTAS'}
                />
            </List>
        </div>
    }}</Values>
}

/** Has the save ask first when it removes everyone registered to a variant, see `EventSlotPlacing`. */
function AskToRemove({ variants, askBeforeSave }: {
    variants: VariantSetup[],
    askBeforeSave: EventSetupBody['props']['askBeforeSave'],
}) {
    const removals = variants.flatMap(({ name, registrationType, slotPlacing }) => (
        registrationType === 'SLOTTED' && slotPlacing?.placing?.removeEveryone
            ? [{ name, count: slotPlacing.placing.registrationIds.length }]
            : []
    ))
    const count = removals.reduce((sum, removal) => sum + removal.count, 0)
    const question = removals.length === 0 ? null : `Lagringen melder av alle de ${count} påmeldte til `
        + `${listInWords(removals.map(removal => removal.name))}, også de på ventelisten, og gir tilbake det de har betalt. `
        + 'Er noen markert som betalt, må dere betale tilbake selv.'
    useLayoutEffect(() => askBeforeSave(question), [question, askBeforeSave])
    return null
}

/** A variant's name, its period, its slots and its quotas. Its name is asked for only where there are several. */
function VariantRegistration({
    members,
    counts,
    savedSlots,
    suggestedSlotsStart,
    quotasAdded,
}: {
    members: EventSetupBody['members'],
    counts: RegistrationCounts,
    /** The slotted variants as they are saved, by their ids. */
    savedSlots: Record<number, SavedSlots>,
    suggestedSlotsStart: Date | null,
    /** Whether a single variant offers to add quotas, which it does once it has been split into quotas. */
    quotasAdded: boolean,
}) {
    const { Field, List, Show, Values } = members
    const { index, count, remove } = Form.useRow()

    return <Values of={['variants']}>{([variants = []]) => {
        const variant = variants.at(index)
        if (!variant) return null
        const { id, quotas } = variant
        const slots = slotsOfSetup(variant)
        const saved = id === undefined ? undefined : savedSlots[id]
        const several = count > 1
        const registered = hasRegistrants(id, counts)
        const waiting = id === undefined ? 0 : counts.variants[id]?.waiting ?? 0
        let addLabel = quotasAdded ? 'Legg til kvote' : undefined
        if (several) addLabel = quotas.length > 1 ? 'Legg til kvote' : 'Del varianten i kvoter'

        return <AdminSection>
            {several && <div className="flex items-center gap-2">
                <div className="flex-1">
                    <Field
                        kind="string"
                        name="variants.name"
                        label="Navn på varianten"
                        className="max-w-none! mt-0!"
                    />
                </div>
                <Button
                    type="button"
                    variant="text"
                    color="error"
                    title={registered ? 'Varianten har påmeldte' : undefined}
                    disabled={registered}
                    onClick={remove}
                >
                    Fjern varianten
                </Button>
            </div>}
            <Field
                kind="registrationType"
                name="variants.registrationType"
                label="Påmeldingstype"
                registered={registered}
            />
            <div className="
                grid grid-cols-2 gap-x-4
                max-mobile:grid-cols-1
            ">
                <Field
                    kind="date"
                    name="variants.registrationStart"
                    label="Påmelding åpner"
                    includeTime
                    required
                />
                <Field
                    kind="date"
                    name="variants.registrationEnd"
                    label="Påmelding stenger"
                    includeTime
                    required
                />
            </div>
            <Show field="variants.registrationType" is="SLOTTED">
                <EventSlotScheduleFields
                    members={members}
                    slots={slots}
                    suggestedStart={suggestedSlotsStart}
                />
                {saved && <Field
                    kind="slotPlacing"
                    name="variants.slotPlacing"
                    label="De som har en tidsluke"
                    errorRoom={false}
                    slots={slotsToPlaceIn(variant, saved)}
                    board={saved.board}
                />}
            </Show>
            <Field
                kind="string"
                name="variants.description"
                label="Kort info over påmeldingen, for eksempel når de skal møte"
                maxLength={120}
                className="max-w-none! mt-0!"
            />
            {/* The order places are given out in, from the first quota down to the waiting list. A quota is dragged. */}
            <div className="flex flex-col gap-3">
                <List
                    name="variants.quotas"
                    reorderable
                    addText={addLabel}
                    newRow={newQuotaSetup(`Kvote ${quotas.length + 1}`)}
                    after={<>
                        {quotas.length > 1 && slots && <SharedOutSlots quotas={quotas} slotCount={slots.length} />}
                        <Show field="waitingList" is={true}>
                            <p className={flowStepClassName}>↓ Når alt er fullt</p>
                            <div className="flex items-center justify-between gap-2 p-3 rounded-inner bg-base-100">
                                <h4 className="m-0">Venteliste</h4>
                                <span className="tabular-nums">{waiting} venter</span>
                            </div>
                        </Show>
                    </>}
                >
                    <QuotaRow
                        members={members}
                        counts={counts}
                        fromSlots={placesFromSlots(variant)}
                    />
                </List>
            </div>
        </AdminSection>
    }}</Values>
}

/** How many of the slots of a variant its several quotas have shared out between them. */
function SharedOutSlots({ quotas, slotCount }: { quotas: QuotaSetup[], slotCount: number }) {
    const places = placesOf(quotas)
    return <p className={`
        m-0 pt-2 text-s
        ${places === slotCount ? 'text-base-content/80' : 'text-warning'}
    `}>
        {places > slotCount
            ? `Kvotene har ${places} plasser, men det er bare ${slotsInWords(slotCount)}.`
            : `${places} av ${slotsInWords(slotCount)} er delt ut på kvotene.`}
    </p>
}

function QuotaRow({ members: { Field, Values }, counts, fromSlots }: {
    members: EventSetupBody['members'],
    counts: RegistrationCounts,
    /** The places the slots of the variant give the quota, and null where they are typed. */
    fromSlots: ReturnType<typeof placesFromSlots>,
}) {
    const { index, count, remove, handle } = Form.useRow()
    const [editingWho, setEditingWho] = useState(false)

    return <Values of={['variants.quotas.id', 'variants.quotas.places', 'variants.quotas.visibilityRequirements']}>
        {([id, places, requirements = []]) => {
            const registrations = id === undefined ? 0 : counts.quotas[id] ?? 0
            const several = count > 1
            const over = typeof places === 'number' ? registrations - places : 0

            return <>
                {index > 0 && <p className={flowStepClassName}>↓ Fylles deretter</p>}
                <section className="flex flex-col gap-2 p-3 rounded-inner bg-base-100">
                    <div className="flex flex-wrap items-center gap-2">
                        {several && handle}
                        {several && <span className="
                            grid place-items-center size-6 shrink-0 rounded-full bg-primary text-primary-content text-s
                            font-bold
                        ">{index + 1}</span>}
                        {several
                            ? <div className="flex-1 min-w-40">
                                <Field
                                    kind="string"
                                    name="variants.quotas.name"
                                    label="Navn på kvoten"
                                    className="max-w-none! mt-0!"
                                />
                            </div>
                            : <span className="flex-1">Antall plasser</span>}
                        {fromSlots
                            ? <Field
                                kind="slotPlaces"
                                name="variants.quotas.places"
                                label="Plasser"
                                slotCount={fromSlots.count}
                            />
                            : <div className="w-28">
                                <Field
                                    kind="number"
                                    name="variants.quotas.places"
                                    label="Plasser"
                                    min={0}
                                    className="w-28! mt-0!"
                                />
                            </div>}
                    </div>
                    <EventQuotaBar taken={registrations} places={places ?? 0} />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-s">
                        <span className="text-base-content/80">
                            {registrations} påmeldt.{' '}
                            <eventQuotaVisibility.Description visibility={{ requirements }} />
                        </span>
                        <div className="flex items-center gap-3">
                            <Button
                                type="button"
                                variant="text"
                                aria-expanded={editingWho}
                                onClick={() => setEditingWho(!editingWho)}
                            >
                                {editingWho ? 'Lukk' : 'Endre hvem'}
                            </Button>
                            {several && <Button
                                type="button"
                                variant="text"
                                color="error"
                                aria-label="Fjern kvoten"
                                title={registrations > 0 ? 'Kvoten har påmeldte' : undefined}
                                disabled={registrations > 0}
                                onClick={remove}
                            >
                                Fjern
                            </Button>}
                        </div>
                    </div>
                    {over > 0 && <p className="m-0 text-s text-warning">
                        Når du lagrer, flyttes {over} til neste kvote de kan melde seg på, eller til ventelisten.
                    </p>}
                    {editingWho && <Field kind="quotaVisibility" name="variants.quotas.visibilityRequirements" />}
                </section>
            </>
        }}
    </Values>
}

function registrationCountsOf(variants: EventSetupBody['props']['event']['variants']): RegistrationCounts {
    return {
        variants: Object.fromEntries(variants.map(variant => [variant.id, {
            registrations: variant.numOfRegistrations,
            waiting: variant.numOnWaitingList,
        }])),
        quotas: Object.fromEntries(variants.flatMap(variant => variant.quotas.map(quota => (
            [quota.id, quota.numOfRegistrations]
        )))),
    }
}
