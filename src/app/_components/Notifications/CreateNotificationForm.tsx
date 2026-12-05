'use client'
import { Form } from '@/components/Form/Declared/Form'
import { SelectString } from '@/components/UI/Select'
import { implementVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import { adminDefaultMembershipRequirements } from '@/components/Visibility/defaultMembershipRequirements'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { notificationChannelContract } from '@/services/notifications/channels/subservice/contract'
import { visibilityRequirementsSchema } from '@/services/visibility/schemas'
import { z } from 'zod'
import type { ImplementedCapability } from '@/hooks/useCapability'
import type { AppHref } from '@/lib/sites/href'
import type { Rule } from '@/services/serviceContract'
import type { VisibilityRequirement } from '@/services/visibility/types'

type Audience = NonNullable<z.input<typeof notificationChannelContract.createNotification.data>['audience']>

type AudienceOption = { label: string, audience: Audience }

const NO_REQUIREMENTS: VisibilityRequirement[] = []

const audienceOfRequirements = z.object({ requirements: visibilityRequirementsSchema })

const audienceRequirements = implementVisibilityUI({
    verb: 'får varselet',
    everyone: 'Alle abonnenter',
    // Sent at once, so to those in the group now.
    defaultMembershipRequirements: adminDefaultMembershipRequirements,
})

const CreateNotificationSubSubmitter = Form.NewSubSubmitter(
    {
        subContract: notificationChannelContract.createNotification,
        kinds: {
            ...Form.kinds,
            /** The audience picked from the options given. */
            audienceOption: Form.defineKind.controlled<{ writes: Audience, props: { options: AudienceOption[] } }>(
                undefined,
                ({ label, field, options }) => <SelectString
                    label={label}
                    value={String(options.findIndex(option => (
                        JSON.stringify(option.audience) === JSON.stringify(field.value)
                    )))}
                    options={options.map((option, position) => ({ value: String(position), label: option.label }))}
                    onChange={position => field.set(options[Number(position)].audience)}
                    onBlur={field.leave}
                    className="max-w-[20rem]"
                />,
            ),
            /** The audience as requirements, which become a visibility of the notification's own. */
            audienceRequirements: Form.defineKind.uncontrolled<{ writes: Audience, props: Record<never, never> }>(
                { requirements: NO_REQUIREMENTS },
                ({ field }) => <audienceRequirements.Field
                    defaultValue={requirementsOf(field.initialValue)}
                    onChange={requirements => field.set({ requirements })}
                />,
            ),
        },
    },
    ({ Field, Result }) => ({ audience }: CreateNotificationProps) => <>
        {audience === 'requirements'
            ? <div className="flex flex-col gap-2">
                <h3 className="m-0">Mottakere</h3>
                <p className="m-0 text-base-content/80 text-[0.9rem]">
                    Varselet går til de som abonnerer på kanalen. Legg til krav for å nå bare noen av dem, for
                    eksempel medlemmene av en komité. Hvem som er med i gruppene, avgjøres når varselet sendes.
                </p>
                <Field kind="audienceRequirements" name="audience" label="Mottakere" />
            </div>
            : <Field kind="audienceOption" name="audience" label="Til" options={audience.options} />}
        <Field kind="string" name="title" label="Tittel" />
        <Field kind="text" name="message" label="Melding" className="max-h-[500px] h-[200px]" />
        <Field kind="string" name="url" label="Lenke (valgfri)" />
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
        <Result>
            {sent => sent !== undefined && <p>
                Varslingen er lagt til i køen. Det kan ta ganske lang tid før alle får varselet.
            </p>}
        </Result>
    </>,
)

/**
 * Creates a notification in a channel, given the owner's submitter of `implementCreateNotificationSubmitter`,
 * bound. The audience is picked from the options given, or set as requirements.
 */
export default function CreateNotificationForm<EntryRule extends Rule, ImplementationParams>({
    submitter,
    channelId,
    audience,
    defaultAudience,
    defaultUrl,
}: {
    submitter: Form.BoundSubmitters<CreateNotificationSubmitter<EntryRule, ImplementationParams>>,
    channelId: number,
    audience: CreateNotificationProps['audience'],
    defaultAudience?: Audience,
    defaultUrl?: AppHref,
}) {
    return <Form.Form
        submitter={submitter}
        params={{ channelId }}
        defaultValues={{ audience: defaultAudience, url: defaultUrl }}
        submitButton={false}
        className="w-full"
        props={{ audience }}
    />
}

/** The owner's submitter of the form, from the capability of its implementation of the entry. */
export function implementCreateNotificationSubmitter<EntryRule extends Rule, ImplementationParams = never>(
    capability: ImplementedCapability<
        typeof notificationChannelContract.createNotification,
        EntryRule,
        ImplementationParams
    >,
): CreateNotificationSubmitter<EntryRule, ImplementationParams> {
    const createNotification = CreateNotificationSubSubmitter.implement(capability)
    return createNotification
}

export type CreateNotificationSubmitter<EntryRule extends Rule, ImplementationParams> = Form.ImplementedSubmitter<
    typeof notificationChannelContract.createNotification,
    EntryRule,
    ImplementationParams,
    never,
    CreateNotificationProps
>

/** Where the audience is set: picked from options, or as requirements, which become a visibility of its own. */
type CreateNotificationProps = { audience: { options: AudienceOption[] } | 'requirements' }

function requirementsOf(audience: unknown) {
    return hasShapeOf(audienceOfRequirements, audience) ? audience.requirements : NO_REQUIREMENTS
}
