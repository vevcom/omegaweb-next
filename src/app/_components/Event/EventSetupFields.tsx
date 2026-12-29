'use client'
import { EventAccessOfSessions, EventQuotaVisibilities, EventSeenBy } from './EventAccessOverview'
import EventPaymentFields from './EventPaymentFields'
import EventRegistrationFields from './EventRegistrationFields'
import EventTagComponent from './EventTag'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { Form } from '@/components/Form/Form'
import { joinTexts } from '@/lib/languages'
import { eventCanBeViewedByOptions } from '@/services/events/constants'
import { eventKinds } from '@/services/events/kinds'
import { requiredLinkedEventProblems } from '@/services/events/setupChecks'
import type { EventSetupBody } from './EventSetupSubmitters'
import type { EventAccess, LinkedEvent } from '@/services/events/types'

/** The body of the setup form, over the tabs of `eventSetupTabs`. */
export default function EventSetupFields({ members, props }: EventSetupBody) {
    const pickText = usePickText()
    const { Field, Values } = members
    const { event, access, adminVisibilityKnown, eventTags, committees, linkedEvent, linkable } = props
    const { linksTo } = eventKinds[event.kind]

    return <>
        <Form.Tab tab="about">
            <Form.Section legend={texts.aboutEvent} columns={2}>
                <Field kind="string" name="name" label={texts.name} />
                <Field kind="string" name="location" label={texts.location} />
                <Field kind="date" name="eventStart" label={texts.start} includeTime required />
                <Field kind="date" name="eventEnd" label={texts.end} includeTime required />
                {/*
                  * Left out when the committees could not be read: offered without the committee
                  * of the event, the select would submit its first option and clear it.
                  */}
                {committees && <Field
                    kind="select"
                    name="hostedByCommitteeId"
                    label={texts.hostedBy}
                    options={[
                        { value: null, label: texts.noCommittee },
                        ...committees.map(committee => ({ value: committee.id, label: committee.name })),
                    ]}
                />}
            </Form.Section>
            <Form.Section legend={texts.company}>
                <Field kind="company" name="companyId" label={texts.company} known={event.company} />
            </Form.Section>
            {linksTo && <Form.Section legend={texts.belongsTo}>
                <Field
                    kind="linkedEvent"
                    name="linkedEventId"
                    label={eventKinds[linksTo].nameText}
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
            <Form.Section legend={texts.map}>
                <Field kind="locationMap" name="locationMap" label={texts.map} />
            </Form.Section>
            <Form.Section legend={texts.tags}>
                <Field
                    kind="choices"
                    name="tagIds"
                    label={texts.tags}
                    options={eventTags.map(tag => ({
                        value: tag.id,
                        label: <EventTagComponent eventTag={tag} />,
                    }))}
                />
            </Form.Section>
            <Form.Section legend={texts.notification}>
                <Field kind="boolean" name="notifyAboutChange" label={texts.notifyRegistered} />
                <p className="m-0 text-s text-base-content/80">
                    {pickText(texts.notifyRegisteredHint)}
                </p>
            </Form.Section>
        </Form.Tab>

        <Form.Tab tab="rules">
            <Form.Section legend={texts.registration} columns={2}>
                <Field kind="boolean" slider name="waitingList" label={texts.waitingList} />
                <Field kind="boolean" slider name="bindingRegistration" label="Bindende påmelding" />
                <Field
                    kind="boolean"
                    slider
                    name="allowRegistrationInMultipleVariants"
                    label={texts.severalVariants}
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
            <Form.Section legend={texts.whoSeesEvent}>
                <div className="max-w-[300px]">
                    <Field
                        kind="select"
                        name="canBeViewedBy"
                        label={texts.visibleTo}
                        options={eventCanBeViewedByOptions}
                    />
                </div>
                {adminVisibilityKnown && <ShownAccess members={members} access={access} part="seenBy" />}
            </Form.Section>
            <div className="flex flex-col gap-2 pb-4">
                <p className="m-0 font-medium">{pickText(texts.whoRegisters)}</p>
                <ShownAccess members={members} access={access} part="quotas" />
            </div>
            {adminVisibilityKnown ? <div className="flex flex-col gap-3 pb-4">
                <p className="m-0 font-medium">{pickText(texts.whoAdministratesEvent)}</p>
                <p className="m-0 text-s text-base-content/80">
                    {pickText(texts.onlyEventAdmin)}
                </p>
                <Field kind="adminVisibility" name="adminRequirements" />
            </div> : <div className="pb-4">
                <p className="m-0 text-base-content/80">{pickText(texts.administratorsHidden)}</p>
                {/* Sends nothing, so the save leaves who administrates as it is, and shows its check. */}
                <Field kind="hidden" name="adminRequirements" label={texts.whoAdministrates} />
            </div>}
            {adminVisibilityKnown && <div className="flex flex-col gap-2 pb-4">
                <p className="m-0 font-medium">{pickText(texts.outcome)}</p>
                <ShownAccess members={members} access={access} part="sessions" />
            </div>}
        </Form.Tab>
        <Field kind="hidden" name="basedOnUpdatedAt" label={texts.lastSaved} />
    </>
}

/** The switch of the seat required, with what the linked event saved lacks for anyone to take one. */
function LinkedEventSeat({ members: { Field, Show }, saved }: {
    members: EventSetupBody['members'],
    saved: LinkedEvent | null,
}) {
    const pickText = usePickText()
    const problems = saved ? requiredLinkedEventProblems(saved) : []
    return <>
        <Field
            kind="boolean"
            slider
            name="requiresLinkedEventSeat"
            label={texts.seatRequired}
        />
        {problems.length > 0 && <Show field="requiresLinkedEventSeat" is>
            <Form.Text className="text-s text-base-content/80">{pickText(joinTexts(problems, ' '))}</Form.Text>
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
