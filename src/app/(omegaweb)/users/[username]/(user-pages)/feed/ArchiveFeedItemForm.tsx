'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { feedCapabilities } from '@/capabilities/notifications/feed/capabilities'

const ArchiveFeedItemSubmitter = Submitter.fromCapability(
    { capability: feedCapabilities.archive },
    ({ Step }) => ({ title, afterSave }: { title: string, afterSave: () => void }) => <>
        <Step afterSave={afterSave} runsWhenGone />
        <Form.SubmitButton.Unstyled className="btn-neutral" aria-label={`Arkiver ${title}`}>
            Arkiver
        </Form.SubmitButton.Unstyled>
        <Form.SubmitError errorRoom={false} />
    </>,
)

type PropTypes = {
    userId: number,
    notificationId: number,
    title: string,
    onArchived: () => void,
}

export default function ArchiveFeedItemForm({ userId, notificationId, title, onArchived }: PropTypes) {
    return (
        <Form.Form
            submitter={Submitter.bind(ArchiveFeedItemSubmitter, {
                params: { userId, notificationId },
                authorizerData: { userId },
            })}
            props={{ title, afterSave: onArchived }}
            submitButton={false}
        />
    )
}
