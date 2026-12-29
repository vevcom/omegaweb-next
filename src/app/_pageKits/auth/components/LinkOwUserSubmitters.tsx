'use client'
import { texts } from '@/pageKits/auth/texts'
import { usePickText } from '#pickText'
import { texts as flowTexts } from '@/components/AccountFlows/texts'
import { authCapabilities } from '@/capabilities/auth/capabilities'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'

export const LinkOwUserSubmitter = Submitter.fromCapability(
    { capability: authCapabilities.sendLinkFeideAccountEmail },
    ({ Field, Result }) => <>
        <Form.Text className="text-m">{texts.linkOldUserExplanation}</Form.Text>
        <Field kind="string" name="usernameOrEmail" label={texts.oldUsernameOrEmail} />
        <Form.SubmitButton>{flowTexts.sendEmail}</Form.SubmitButton>
        <Result>{sent => <LinkEmailSent sent={sent !== undefined} />}</Result>
    </>,
)

function LinkEmailSent({ sent }: { sent: boolean }) {
    const pickText = usePickText()
    return <p>{sent && pickText(texts.linkEmailSentIfFound)}</p>
}
