'use client'
import AdminSection from './AdminSection'
import { SetEventPublishedSubmitter } from './EventSetupSubmitters'
import { DestroyEventSubmitter } from './EventSubmitters'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { LanguageText } from '@/lib/languages'
import type { EventAccess, EventDetailed } from '@/services/events/types'
import type { EventPagesConfig } from '@/pageKits/events/config'

type PropTypes = {
    event: Pick<EventDetailed, 'id' | 'published'>,
    /** What the authorizer of publishing reads, with who administrates the event, which it takes to publish it. */
    access: EventAccess,
    config: EventPagesConfig,
    /** What publishing the event as it is saved would be refused with. */
    problems: LanguageText[],
}

/** Publishing the event once it has what it needs, and deleting it. */
export default function EventPublishing({ event, access, config, problems }: PropTypes) {
    const pickText = usePickText()

    return <div className="flex flex-col gap-4 min-w-0">
        <h2 className="m-0">{pickText(texts.publishing)}</h2>

        <Form.Allowed submitter={Submitter.bind(SetEventPublishedSubmitter, { authorizerData: access })}>
            <AdminSection>
                <p>
                    {pickText(event.published
                        ? texts.isPublished
                        : texts.isDraft({ company: access.companyId !== null }))}
                </p>
                {!event.published && problems.length > 0 && <>
                    <p className="font-medium">{pickText(texts.missingBeforePublishing)}</p>
                    <ul className="m-0 pl-5">
                        {problems.map((problem, index) => <li key={index}>{pickText(problem)}</li>)}
                    </ul>
                </>}
                <Form.Form
                    submitter={Submitter.bind(SetEventPublishedSubmitter, {
                        params: { id: event.id },
                        authorizerData: access,
                    })}
                    defaultValues={{ published: !event.published }}
                    refreshOnSuccess
                    submitText={event.published ? texts.unpublish : texts.publish}
                    submitColor={event.published ? 'error' : 'success'}
                    disabled={!event.published && problems.length > 0}
                    className="w-auto!"
                />
            </AdminSection>
        </Form.Allowed>

        <Form.Allowed submitter={Submitter.bind(DestroyEventSubmitter, { authorizerData: access })}>
            <AdminSection title={texts.deleteEvent}>
                <p>
                    {pickText(texts.deleteEventHint)}
                </p>
                <Form.Form
                    submitter={Submitter.bind(DestroyEventSubmitter, { params: { id: event.id }, authorizerData: access })}
                    navigateWith={config}
                    refreshOnSuccess
                    submitText={texts.deleteEvent}
                    submitColor="error"
                    confirmation={{
                        confirm: true,
                        text: 'Er du sikker på at du vil slette dette arrangementet?'
                    }}
                />
            </AdminSection>
        </Form.Allowed>
    </div>
}
