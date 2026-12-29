'use client'
import AdminSection from './AdminSection'
import { eventQuotaVisibility } from './eventVisibility'
import EventQuotaBar from './EventQuotaBar'
import EventSlotScheduleFields from './EventSlotScheduleFields'
import { hasRegistrants, shapeOf } from './EventSetupKinds'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { firstVariantSetup, slotsStartOf } from '@/services/events/firstSetup'
import { newQuotaSetup, newVariantSetup, slotsOfSetup, slotsToPlaceIn } from '@/services/events/setupDraft'
import { placesOf } from '@/services/events/quotas/placesOf'
import { texts as popUpTexts } from '@/components/PopUp/texts'
import { Form } from '@/components/Form/Form'
import Button from '@/components/UI/Button'
import { useLayoutEffect, useState } from 'react'
import type { LanguageText } from '@/lib/languages'
import type { RegistrationCounts } from './EventSetupKinds'
import type { EventSetupBody } from './EventSetupSubmitters'
import type { QuotaSetup, SavedSlots, VariantSetup } from '@/services/events/setupDraft'

const flowStepClassName = 'm-0 py-1 pl-3 text-s text-base-content/80'

/**
 * Where the variants and quotas of an event are edited. Nothing here is saved until the form is,
 * so the cards at the top only change what the form will send.
 */
export default function EventRegistrationFields({ members, props: { event, slotBoards, askBeforeSave } }: EventSetupBody) {
    const pickText = usePickText()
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
                label={texts.registration}
                eventStart={eventStart}
                counts={counts}
                firstVariant={firstVariantSetup(event.kind, formTime)}
            />

            {shape === 'NONE' && <p className="m-0 text-base-content/80">{pickText(texts.shownWithoutRegistration)}</p>}

            <List
                name="variants"
                namedBy="name"
                className="flex flex-col gap-4"
                addText={variants.length > 1 ? texts.addVariant : undefined}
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
        + `${removals.map(removal => removal.name).join(' og ')}, også de på ventelisten, og gir tilbake det de har betalt. `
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
    const pickText = usePickText()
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
        let addLabel: LanguageText | undefined = quotasAdded ? texts.addQuota : undefined
        if (several) addLabel = quotas.length > 1 ? texts.addQuota : texts.splitIntoQuotas

        return <AdminSection>
            {several && <div className="flex items-center gap-2">
                <div className="flex-1">
                    <Field
                        kind="string"
                        name="variants.name"
                        label={texts.variantName}
                        className="max-w-none! mt-0!"
                    />
                </div>
                <Button
                    type="button"
                    variant="text"
                    color="error"
                    title={registered ? texts.variantHasRegistrants : undefined}
                    disabled={registered}
                    onClick={remove}
                >
                    {texts.removeVariant}
                </Button>
            </div>}
            <Field
                kind="registrationType"
                name="variants.registrationType"
                label={texts.registrationType}
                registered={registered}
            />
            <div className="
                grid grid-cols-2 gap-x-4
                max-mobile:grid-cols-1
            ">
                <Field
                    kind="date"
                    name="variants.registrationStart"
                    label={texts.registrationOpens}
                    includeTime
                    required
                />
                <Field
                    kind="date"
                    name="variants.registrationEnd"
                    label={texts.registrationCloses}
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
                    label={texts.slotHolders}
                    errorRoom={false}
                    slots={slotsToPlaceIn(variant, saved)}
                    board={saved.board}
                />}
            </Show>
            <Field
                kind="string"
                name="variants.description"
                label={texts.registrationInfo}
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
                            <p className={flowStepClassName}>{pickText(texts.onceFull)}</p>
                            <div className="flex items-center justify-between gap-2 p-3 rounded-inner bg-base-100">
                                <h4 className="m-0">{pickText(texts.waitingList)}</h4>
                                <span className="tabular-nums">{pickText(texts.waiting(waiting))}</span>
                            </div>
                        </Show>
                    </>}
                >
                    <QuotaRow
                        members={members}
                        counts={counts}
                        slotted={variant.registrationType === 'SLOTTED'}
                        slotCount={slots?.length ?? null}
                    />
                </List>
            </div>
        </AdminSection>
    }}</Values>
}

/** How many of the slots of a variant its several quotas have shared out between them. */
function SharedOutSlots({ quotas, slotCount }: { quotas: QuotaSetup[], slotCount: number }) {
    const pickText = usePickText()
    const places = placesOf(quotas)
    return <p className={`
        m-0 pt-2 text-s
        ${places === slotCount ? 'text-base-content/80' : 'text-warning'}
    `}>
        {pickText(places > slotCount
            ? texts.fewerSlotsThanPlaces({ places, slots: slotCount })
            : texts.slotsSharedOut({ places, slots: slotCount }))}
    </p>
}

function QuotaRow({ members: { Field, Values }, counts, slotted, slotCount }: {
    members: EventSetupBody['members'],
    counts: RegistrationCounts,
    /** The places of the one quota of a slotted variant are its slots, and not typed. */
    slotted: boolean,
    /** Null while the schedule of the variant gives no slots. */
    slotCount: number | null,
}) {
    const { index, count, remove, handle } = Form.useRow()
    const pickText = usePickText()
    const [editingWho, setEditingWho] = useState(false)

    return <Values of={['variants.quotas.id', 'variants.quotas.places', 'variants.quotas.visibilityRequirements']}>
        {([id, places, requirements = []]) => {
            const registrations = id === undefined ? 0 : counts.quotas[id] ?? 0
            const several = count > 1
            const over = typeof places === 'number' ? registrations - places : 0

            return <>
                {index > 0 && <p className={flowStepClassName}>{pickText(texts.filledNext)}</p>}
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
                                    label={texts.quotaName}
                                    className="max-w-none! mt-0!"
                                />
                            </div>
                            : <span className="flex-1">{pickText(texts.numberOfPlaces)}</span>}
                        {slotted && !several
                            ? <Field
                                kind="slotPlaces"
                                name="variants.quotas.places"
                                label={texts.places}
                                slotCount={slotCount}
                            />
                            : <div className="w-28">
                                <Field
                                    kind="number"
                                    name="variants.quotas.places"
                                    label={texts.places}
                                    min={0}
                                    className="w-28! mt-0!"
                                />
                            </div>}
                    </div>
                    <EventQuotaBar taken={registrations} places={places ?? 0} />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-s">
                        <span className="text-base-content/80">
                            {pickText(texts.countRegistered(registrations))}.{' '}
                            <eventQuotaVisibility.Description visibility={{ requirements }} />
                        </span>
                        <div className="flex items-center gap-3">
                            <Button
                                type="button"
                                variant="text"
                                aria-expanded={editingWho}
                                onClick={() => setEditingWho(!editingWho)}
                            >
                                {editingWho ? popUpTexts.close : texts.changeWho}
                            </Button>
                            {several && <Button
                                type="button"
                                variant="text"
                                color="error"
                                aria-label={texts.removeQuota}
                                title={registrations > 0 ? texts.quotaHasRegistrants : undefined}
                                disabled={registrations > 0}
                                onClick={remove}
                            >
                                {popUpTexts.remove}
                            </Button>}
                        </div>
                    </div>
                    {over > 0 && <p className="m-0 text-s text-warning">
                        {pickText(texts.movedOnSave(over))}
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
