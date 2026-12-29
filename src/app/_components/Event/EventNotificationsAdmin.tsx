'use client'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { eventNotificationCapabilities } from '@/capabilities/events/notifications/capabilities'
import { eventNotificationClientCapabilities } from '@/capabilities/events/notifications/clientCapabilities'
import { usePickText } from '#pickText'
import PickedText from '@/components/UI/PickedText'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import CreateNotificationForm from '@/components/Notifications/CreateNotificationForm'
import type { AppHref } from '@/lib/sites/href'
import type { EventAccess } from '@/services/events/types'

const EventPaymentReminderSubmitter = Submitter.fromCapability(
    { capability: eventNotificationCapabilities.createPaymentReminder },
    ({ Result }) => <>
        <Form.SubmitButton confirmation={{ confirm: true, text: 'Vil du minne alle som ikke har betalt på å betale?' }}>
            Send betalingspåminnelse
        </Form.SubmitButton>
        <Result>
            {sent => sent !== undefined && <p className="mt-3 text-s text-base-content/80">
                <PickedText>{texts.reminderQueued}</PickedText>
            </p>}
        </Result>
    </>,
)

const sectionClassName = `
    flex flex-col gap-3 p-4 bg-base-300 rounded-inner
    [&>h3]:m-0 [&>h3]:text-l
    [&>p]:m-0 [&>p]:text-s [&>p]:text-base-content/80
`

/** What the organisers send to those the event concerns: a reminder to pay, and whatever else they have to say. */
export default function EventNotificationsAdmin({
    event,
    eventHref,
    access,
}: {
    event: { id: number, takesPayment: boolean, generalNotificationChannelId: number },
    /** The event's page, which the notification links to unless another is given. */
    eventHref: AppHref,
    access: EventAccess,
}) {
    const pickText = usePickText()
    const audienceOptions = [
        { label: texts.allWhoCanRegister, audience: { canRegisterForEventId: event.id } },
        { label: texts.thoseRegistered, audience: { registeredForEventId: event.id } },
    ]

    return <div className="
        flex flex-col gap-4 min-w-[min(80vw,40rem)]
        [&>h2]:m-0
    ">
        <h2>{pickText(texts.notify)}</h2>

        {event.takesPayment && <section className={sectionClassName}>
            <h3>{pickText(texts.paymentReminder)}</h3>
            <p>
                {pickText(texts.paymentReminderExplained)}
            </p>
            <Form.Form
                submitter={Submitter.bind(EventPaymentReminderSubmitter, {
                    params: { eventId: event.id },
                    authorizerData: access,
                })}
                submitButton={false}
            />
        </section>}

        <section className={sectionClassName}>
            <h3>{pickText(texts.newNotification)}</h3>
            <p>{pickText(texts.newNotificationExplained)}</p>
            <CreateNotificationForm
                capability={ClientCapabilities.bind(
                    ClientCapabilities.under(eventNotificationClientCapabilities, 'createNotification'),
                    {
                        implementationParams: { eventId: event.id },
                        authorizerData: access,
                    },
                )}
                channelId={event.generalNotificationChannelId}
                audience={{ options: audienceOptions }}
                defaultAudience={audienceOptions[0].audience}
                defaultUrl={eventHref}
            />
        </section>
    </div>
}
