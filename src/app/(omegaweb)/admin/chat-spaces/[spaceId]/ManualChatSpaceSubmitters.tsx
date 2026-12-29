'use client'
import { texts } from '@/app/(omegaweb)/admin/chat-spaces/texts'
import { texts as spaceAdminTexts } from '@/components/Chat/SpaceAdmin/texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { manualChatSpaceCapabilities } from '@/capabilities/manualChat/capabilities'
import { appHref } from '@/lib/sites/href'

export const AddManualChatSpaceAdminsSubmitter = Submitter.fromCapability(
    { capability: manualChatSpaceCapabilities.addAdmins },
    ({ Field, Values }) => <>
        <Values of={['userIds']}>
            {([userIds]) => userIds && userIds.length > 0 && <Form.SubmitButton>
                {spaceAdminTexts.addUsers(userIds.length)}
            </Form.SubmitButton>}
        </Values>
        <Field kind="users" name="userIds" label={texts.newToRunIt} />
    </>,
)

export const RemoveManualChatSpaceAdminsSubmitter = Submitter.fromCapability(
    { capability: manualChatSpaceCapabilities.removeAdmins },
    ({ Field }) => <Field kind="hidden" name="userIds" label={texts.runsIt} />,
)

export const DestroyManualChatSpaceSubmitter = Submitter.fromCapability({
    capability: manualChatSpaceCapabilities.chatSpace.destroy,
    navigateOnSuccess: () => appHref('/admin/chat-spaces'),
})
