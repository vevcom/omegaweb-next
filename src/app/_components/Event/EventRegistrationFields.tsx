'use client'
import AdminSection from './AdminSection'
import { eventQuotaVisibility } from './eventVisibility'
import EventQuotaBar from './EventQuotaBar'
import { hasRegistrants, shapeOf } from './EventSetupKinds'
import { firstVariantSetup } from '@/services/events/firstSetup'
import { newQuotaSetup, newVariantSetup } from '@/services/events/setupDraft'
import { Form } from '@/components/Form/Form'
import Button from '@/components/UI/Button'
import { useState } from 'react'
import type { RegistrationCounts } from './EventSetupKinds'
import type { EventSetupBody } from './EventSetupSubmitters'

const flowStepClassName = 'm-0 py-1 pl-3 text-s text-base-content/80'

/**
 * Where the variants and quotas of an event are edited. Nothing here is saved until the form is,
 * so the cards at the top only change what the form will send.
 */
export default function EventRegistrationFields({ members, props: { event } }: EventSetupBody) {
    const { Field, List, Values } = members
    const { eventStart } = event
    const counts = registrationCountsOf(event.variants)

    return <Values of={['variants', 'eventStart', 'eventEnd']}>{([
        variants = [],
        formEventStart = eventStart,
        formEventEnd = event.eventEnd,
    ]) => {
        const shape = shapeOf(variants)

        return <div className="flex flex-col gap-4 min-w-0 pb-4">
            <Field
                kind="registrationShape"
                name="variants"
                label="Påmelding"
                eventStart={eventStart}
                counts={counts}
                firstVariant={firstVariantSetup(event.kind, { eventStart: formEventStart, eventEnd: formEventEnd })}
            />

            {shape === 'NONE' && <p className="m-0 text-base-content/80">Arrangementet vises uten påmelding.</p>}

            <List
                name="variants"
                namedBy="name"
                className="flex flex-col gap-4"
                addText={variants.length > 1 ? 'Legg til variant' : undefined}
                newRow={newVariantSetup(`Variant ${variants.length + 1}`, eventStart, variants.at(0))}
            >
                <VariantRegistration members={members} counts={counts} quotasAdded={shape === 'QUOTAS'} />
            </List>
        </div>
    }}</Values>
}

/** A variant's name, its period and its quotas. Its name is asked for only where there are several. */
function VariantRegistration({ members, counts, quotasAdded }: {
    members: EventSetupBody['members'],
    counts: RegistrationCounts,
    /** Whether a single variant offers to add quotas, which it does once it has been split into quotas. */
    quotasAdded: boolean,
}) {
    const { Field, List, Show, Values } = members
    const { count, remove } = Form.useRow()

    return <Values of={['variants.id', 'variants.quotas']}>{([id, quotas = []]) => {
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
                    after={<Show field="waitingList" is={true}>
                        <p className={flowStepClassName}>↓ Når alt er fullt</p>
                        <div className="flex items-center justify-between gap-2 p-3 rounded-inner bg-base-100">
                            <h4 className="m-0">Venteliste</h4>
                            <span className="tabular-nums">{waiting} venter</span>
                        </div>
                    </Show>}
                >
                    <QuotaRow members={members} counts={counts} />
                </List>
            </div>
        </AdminSection>
    }}</Values>
}

function QuotaRow({ members: { Field, Values }, counts }: {
    members: EventSetupBody['members'],
    counts: RegistrationCounts,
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
                        <div className="w-28">
                            <Field
                                kind="number"
                                name="variants.quotas.places"
                                label="Plasser"
                                min={0}
                                className="w-28! mt-0!"
                            />
                        </div>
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
