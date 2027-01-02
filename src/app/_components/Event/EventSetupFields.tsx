'use client'
import { EventAccessOfSessions, EventQuotaVisibilities, EventSeenBy } from './EventAccessOverview'
import EventPaymentFields from './EventPaymentFields'
import EventRegistrationFields from './EventRegistrationFields'
import EventTagComponent from './EventTag'
import { Form } from '@/components/Form/Form'
import { eventCanBeViewedByOptions } from '@/services/events/constants'
import { eventKinds } from '@/services/events/kinds'
import { requiredLinkedEventProblems } from '@/services/events/setupChecks'
import type { EventSetupBody } from './EventSetupSubmitters'
import type { EventAccess, LinkedEvent } from '@/services/events/types'

/** The body of the setup form, over the tabs of `eventSetupTabs`. */
export default function EventSetupFields({ members, props }: EventSetupBody) {
    const { Field, Values } = members
    const { event, access, adminVisibilityKnown, eventTags, committees, linkedEvent, linkable } = props
    const { linksTo } = eventKinds[event.kind]

    return <>
        <Form.Tab tab="about">
            <Form.Section legend="Om arrangementet" columns={2}>
                <Field kind="string" name="name" label="Navn" />
                <Field kind="string" name="location" label="Sted" />
                <Field kind="date" name="eventStart" label="Start" includeTime required />
                <Field kind="date" name="eventEnd" label="Slutt" includeTime required />
                {/*
                  * Left out when the committees could not be read: offered without the committee
                  * of the event, the select would submit its first option and clear it.
                  */}
                {committees && <Field
                    kind="select"
                    name="hostedByCommitteeId"
                    label="Arrangeres av"
                    options={[
                        { value: null, label: 'Ingen komité' },
                        ...committees.map(committee => ({ value: committee.id, label: committee.name })),
                    ]}
                />}
            </Form.Section>
            <Form.Section legend="Bedrift">
                <Field kind="company" name="companyId" label="Bedrift" known={event.company} />
            </Form.Section>
            {linksTo && <Form.Section legend="Hører til">
                <Field
                    kind="linkedEvent"
                    name="linkedEventId"
                    label={eventKinds[linksTo].name}
                    saved={linkedEvent}
                    linkable={linkable}
                />
                {/* Read only while the event is linked, so it is offered only while an event is picked. */}
                <Values of={['linkedEventId']}>{([picked]) => (
                    (picked === undefined ? linkedEvent : picked) !== null && <LinkedEventSeat
                        members={members}
                        saved={picked === undefined ? linkedEvent : null}
                    />
                )}</Values>
            </Form.Section>}
            <Form.Section legend="Kart">
                <Field kind="locationMap" name="locationMap" label="Kart" />
            </Form.Section>
            <Form.Section legend="Tagger">
                <Field
                    kind="choices"
                    name="tagIds"
                    label="Tagger"
                    options={eventTags.map(tag => ({
                        value: tag.id,
                        label: <EventTagComponent eventTag={tag} />,
                    }))}
                />
            </Form.Section>
            <Form.Section legend="Varsling">
                <Field kind="boolean" name="notifyAboutChange" label="Varsle de påmeldte om endringen" />
                <p className="m-0 text-s text-base-content/80">
                    Endrer du tid eller sted, bør de som er meldt på få beskjed. De får varselet i kanalen for viktig
                    informasjon om arrangementet.
                </p>
            </Form.Section>
        </Form.Tab>

        <Form.Tab tab="rules">
            <Form.Section legend="Påmelding" columns={2}>
                <Field kind="boolean" slider name="waitingList" label="Venteliste" />
                <Field kind="boolean" slider name="bindingRegistration" label="Bindende påmelding" />
                <Field kind="boolean" slider name="requiresPhoneNumber" label="Krever mobilnummer" />
                <Field
                    kind="boolean"
                    slider
                    name="allowRegistrationInMultipleVariants"
                    label="Plass i flere varianter"
                />
            </Form.Section>
        </Form.Tab>

        <Form.Tab tab="registration">
            <EventRegistrationFields members={members} props={props} />
        </Form.Tab>

        <Form.Tab tab="payment">
            <EventPaymentFields members={members} props={props} />
        </Form.Tab>

        <Form.Tab tab="access">
            <Form.Section legend="Hvem kan se arrangementet">
                <div className="max-w-[300px]">
                    <Field
                        kind="select"
                        name="canBeViewedBy"
                        label="Synlig for"
                        options={eventCanBeViewedByOptions}
                    />
                </div>
                {adminVisibilityKnown && <ShownAccess members={members} access={access} part="seenBy" />}
            </Form.Section>
            <div className="flex flex-col gap-2 pb-4">
                <p className="m-0 font-medium">Hvem kan melde seg på</p>
                <ShownAccess members={members} access={access} part="quotas" />
            </div>
            {adminVisibilityKnown ? <div className="flex flex-col gap-3 pb-4">
                <p className="m-0 font-medium">Hvem kan administrere arrangementet</p>
                <p className="m-0 text-s text-base-content/80">
                    Uten grupper kan bare de med rettigheten EVENT_ADMIN administrere arrangementet.
                </p>
                <Field kind="adminVisibility" name="adminRequirements" />
            </div> : <div className="pb-4">
                <p className="m-0 text-base-content/80">Du kan ikke se hvem som administrerer arrangementet.</p>
                {/* Sends nothing, so the save leaves who administrates as it is, and shows its check. */}
                <Field kind="hidden" name="adminRequirements" label="Hvem kan administrere" />
            </div>}
            {adminVisibilityKnown && <div className="flex flex-col gap-2 pb-4">
                <p className="m-0 font-medium">Slik blir det</p>
                <ShownAccess members={members} access={access} part="sessions" />
            </div>}
        </Form.Tab>
        <Field kind="hidden" name="basedOnUpdatedAt" label="Sist lagret" />
    </>
}

/** The switch of the seat required, with what the linked event saved lacks for anyone to take one. */
function LinkedEventSeat({ members: { Field, Show }, saved }: {
    members: EventSetupBody['members'],
    saved: LinkedEvent | null,
}) {
    const problems = saved ? requiredLinkedEventProblems(saved) : []
    return <>
        <Field
            kind="boolean"
            slider
            name="requiresLinkedEventSeat"
            label="Påmelding krever plass på presentasjonen"
        />
        {problems.length > 0 && <Show field="requiresLinkedEventSeat" is>
            <Form.Text className="text-s text-base-content/80">{problems.join(' ')}</Form.Text>
        </Show>}
    </>
}

/** What who sees and administrates the event, as the form has it, gives. */
function ShownAccess({ members: { Values }, access, part }: {
    members: EventSetupBody['members'],
    access: EventAccess,
    part: 'seenBy' | 'quotas' | 'sessions',
}) {
    return <Values of={['canBeViewedBy', 'adminRequirements', 'variants', 'companyId']}>{([
        canBeViewedBy = access.canBeViewedBy,
        adminRequirements = access.adminVisibility.requirements,
        variants = [],
        companyId = access.companyId,
    ]) => {
        const shown = {
            ...access,
            canBeViewedBy,
            companyId,
            // The save refuses an empty editor, so until then no one is shown as administrating.
            adminVisibility: { requirements: adminRequirements.length > 0 ? adminRequirements : [{ conditions: [] }] },
            quotaVisibilities: variants.flatMap(variant => variant.quotas.map(quota => ({
                requirements: quota.visibilityRequirements ?? [],
            }))),
        }
        if (part === 'seenBy') return <EventSeenBy access={shown} />
        if (part === 'quotas') return <EventQuotaVisibilities variants={variants} />
        return <EventAccessOfSessions access={shown} />
    }}</Values>
}
