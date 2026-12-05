'use client'
import { Form } from '@/components/Form/Declared/Form'
import { eventNotificationCapabilities } from '@/capabilities/events/notifications/capabilities'
import { implementCreateNotificationSubmitter } from '@/components/Notifications/CreateNotificationForm'

export const eventNotificationSubmitter = implementCreateNotificationSubmitter(
    eventNotificationCapabilities.createNotification,
)

export const EventPaymentReminderSubmitter = Form.NewSubmitter(
    { capability: eventNotificationCapabilities.createPaymentReminder },
    ({ Result }) => <>
        <Form.SubmitButton confirmation={{ confirm: true, text: 'Vil du minne alle som ikke har betalt på å betale?' }}>
            Send betalingspåminnelse
        </Form.SubmitButton>
        <Result>
            {sent => sent !== undefined && <p className="mt-3 text-s text-base-content/80">
                Påminnelsen er lagt i køen.
            </p>}
        </Result>
    </>,
)
