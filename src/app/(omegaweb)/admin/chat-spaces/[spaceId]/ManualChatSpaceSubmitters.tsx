'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { manualChatSpaceCapabilities } from '@/capabilities/manualChat/capabilities'
import { adminRoutes } from '@/app/(omegaweb)/admin/routes'

export const AddManualChatSpaceAdminsSubmitter = Submitter.fromCapability(
    { capability: manualChatSpaceCapabilities.addAdmins },
    ({ Field, Values }) => <>
        <Values of={['userIds']}>
            {([userIds]) => userIds && userIds.length > 0 && <Form.SubmitButton.Styled>
                Legg til {userIds.length} bruker(e)
            </Form.SubmitButton.Styled>}
        </Values>
        <Field kind="users" name="userIds" label="Nye som styrer" />
    </>,
)

export const RemoveManualChatSpaceAdminsSubmitter = Submitter.fromCapability(
    { capability: manualChatSpaceCapabilities.removeAdmins },
    ({ Field }) => ({ name }: { name: string }) => <>
        <Field kind="hidden" name="userIds" label="Styrer" />
        <Form.SubmitButton.Icon.Unlink
            label={`Fjern ${name} fra dem som styrer chatområdet`}
            confirmation={`Fjerne ${name} fra dem som styrer chatområdet?`}
        />
        <Form.SubmitError errorRoom={false} alignRight />
    </>,
)

export const DestroyManualChatSpaceSubmitter = Submitter.fromCapability({
    capability: manualChatSpaceCapabilities.chatSpace.destroy,
    navigateOnSuccess: () => adminRoutes.chatSpaces.href,
})
