'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { manualChatSpaceCapabilities } from '@/capabilities/manualChat/capabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'

export const AddManualChatSpaceAdminsSubmitter = Submitter.fromCapability(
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

export const RemoveManualChatSpaceAdminsSubmitter = Submitter.fromCapability(
    { capability: manualChatSpaceCapabilities.removeAdmins },
    ({ Field }) => <Field kind="hidden" name="userIds" label="Styrer" />,
)

export const DestroyManualChatSpaceSubmitter = Submitter.fromCapability({
    capability: manualChatSpaceCapabilities.chatSpace.destroy,
    navigateOnSuccess: () => adminRoutes.chatSpaces.href,
})
