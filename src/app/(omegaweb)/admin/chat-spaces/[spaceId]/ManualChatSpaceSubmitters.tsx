'use client'
import { Form } from '@/components/Form/Declared/Form'
import { manualChatSpaceCapabilities } from '@/capabilities/manualChat/capabilities'
import type { AppHref } from '@/lib/sites/href'

export const AddManualChatSpaceAdminsSubmitter = Form.NewSubmitter(
    { capability: manualChatSpaceCapabilities.addAdmins },
    ({ Field, Values }) => <>
        <Values of={['userIds']}>
            {([userIds]) => userIds && userIds.length > 0 && <Form.SubmitButton>
                Legg til {userIds.length} bruker(e)
            </Form.SubmitButton>}
        </Values>
        <Field kind="users" name="userIds" label="Nye som styrer" />
    </>,
)

export const RemoveManualChatSpaceAdminsSubmitter = Form.NewSubmitter(
    { capability: manualChatSpaceCapabilities.removeAdmins },
    ({ Field }) => <Field kind="hidden" name="userIds" label="Styrer" />,
)

export const DestroyManualChatSpaceSubmitter = Form.NewSubmitter({
    capability: manualChatSpaceCapabilities.chatSpace.destroy,
    navigateOnSuccess: (saved, spacesHref: AppHref) => spacesHref,
})
