'use client'
import { Form } from '@/components/Form/Declared/Form'
import { SelectString } from '@/components/UI/Select'
import { implementVisibilityComponents } from '@/components/Visibility/VisibilityComponents'
import { adminDefaultMembershipRequirements } from '@/components/Visibility/defaultMembershipRequirements'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { visibilityRequirementsSchema } from '@/services/visibility/schemas'
import { z } from 'zod'
import type { AppHref } from '@/lib/sites/href'
import type { VisibilityRequirement } from '@/services/visibility/types'
import type { ReactNode } from 'react'

type Audience = NonNullable<z.input<typeof notificationChannelContract.createNotification.data>['audience']>

type AudienceOption = { label: string, audience: Audience }

const NO_REQUIREMENTS: VisibilityRequirement[] = []

const audienceOfRequirements = z.object({ requirements: visibilityRequirementsSchema })

const audienceRequirements = implementVisibilityComponents({
    verb: 'får varselet',
    everyone: 'Alle abonnenter',
    // Sent at once, so to those in the group now.
    defaultMembershipRequirements: adminDefaultMembershipRequirements,
})

export const {
    Submitter: CreateNotificationSubSubmitter,
    Field: CreateNotificationField,
    Result: CreateNotificationResult,
} = Form.SubSubmitter({
    subContract: notificationChannelContract.createNotification,
    kinds: {
        ...Form.kinds,
        /** The audience picked from the options given. */
        audienceOption: Form.defineKind<{ writes: Audience, props: { options: AudienceOption[] } }>(
            undefined,
            ({ label, field, options }) => <SelectString
                label={label}
                value={String(options.findIndex(option => JSON.stringify(option.audience) === JSON.stringify(field.value)))}
                options={options.map((option, position) => ({ value: String(position), label: option.label }))}
                onChange={position => field.set(options[Number(position)].audience)}
                onBlur={field.leave}
                className="max-w-[20rem]"
            />,
        ),
        /** The audience as requirements, which become a visibility of the notification's own. */
        audienceRequirements: Form.defineKind<{ writes: Audience, props: Record<never, never> }>(
            { requirements: NO_REQUIREMENTS },
            ({ field }) => <audienceRequirements.Field
                requirements={requirementsOf(field.value)}
                onChange={requirements => field.set({ requirements })}
            />,
            { uncontrolled: true },
        ),
    },
})

/**
 * Creates a notification in a channel, inside the submitter of the owner of the channel. The
 * audience is set by a field given as children, or left open without one.
 */
export default function CreateNotificationForm({
    channelId,
    defaultAudience,
    defaultUrl,
    children,
}: {
    channelId: number,
    defaultAudience?: Audience,
    defaultUrl?: AppHref,
    children?: ReactNode,
}) {
    return <CreateNotificationSubSubmitter
        params={{ channelId }}
        defaultValues={{ audience: defaultAudience, url: defaultUrl }}
        submitButton={false}
        className="w-full"
    >
        {children}
        <CreateNotificationField kind="string" name="title" label="Tittel" />
        <CreateNotificationField kind="text" name="message" label="Melding" className="max-h-[500px] h-[200px]" />
        <CreateNotificationField kind="string" name="url" label="Lenke (valgfri)" />
        <Form.Text>
            <p>
                Lenken er en sti på nettsiden, for eksempel /events. Push-varselet åpner den når man trykker på
                det, og e-postene lenker til den.
            </p>
        </Form.Text>
        <Form.Text>
            <p>
                Vil du gjøre varselet mer personlig, kan du bruke brukerinformasjon i det.
                Under er en liste med kommandoer. Sendes varselet bare som e-post, kan du skrive i Markdown.
            </p>
        </Form.Text>
        <Form.Text>
            <table>
                <tbody>
                    <tr>
                        <th>%n</th>
                        <td>Fornavn</td>
                    </tr>
                    <tr>
                        <th>%N</th>
                        <td>Fullt navn</td>
                    </tr>
                    <tr>
                        <th>%u</th>
                        <td>Brukernavn</td>
                    </tr>
                </tbody>
            </table>
        </Form.Text>
        <Form.SubmitButton>Send varsel</Form.SubmitButton>
        <CreateNotificationResult>
            {sent => sent !== undefined && <p>
                Varslingen er lagt til i køen. Det kan ta ganske lang tid før alle får varselet.
            </p>}
        </CreateNotificationResult>
    </CreateNotificationSubSubmitter>
}

function requirementsOf(audience: unknown) {
    return hasShapeOf(audienceOfRequirements, audience) ? audience.requirements : NO_REQUIREMENTS
}
