'use client'
import { texts } from '@/pageKits/auth/texts'
import { usePickText } from '#pickText'
import { texts as flowTexts } from '@/components/AccountFlows/texts'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { authLinks } from '@/pageKits/auth/links'
import useSiteRouter from '@/hooks/useSiteRouter'
import type { AuthPagesConfig } from '@/pageKits/auth/config'
import type { AppHref } from '@/lib/sites/href'

const emailRegistrationConfig = { capability: userCapabilities.registerNewEmail }

export const EmailRegistrationSubmitter = Submitter.fromCapability(
    emailRegistrationConfig,
    members => (props: EmailRegistrationProps) => <>
        {props.createdByFeideLoginOnOmegawebNext && (
            <Form.Text className="text-m">{texts.chooseIfNeverHadUser}</Form.Text>
        )}
        <Form.Text className="text-m">{texts.whichEmail}</Form.Text>
        <Form.Text className="text-m">
            {props.trustedFeideEmail
                ? texts.feideEmailAlreadyConfirmed(props.trustedFeideEmail)
                : texts.confirmationWillBeSent}
        </Form.Text>
        <members.Field kind="string" name="email" label={flowTexts.email} />
        <Form.SubmitButton>{texts.saveEmail}</Form.SubmitButton>
        <members.Result>{result => result && !result.verified && <ConfirmationSent {...result} />}</members.Result>
        <RegisterWhenVerified members={members} props={props} />
    </>,
)

/**
 * The site's config and where the registration goes on to, and of a Feide login, the email it trusts as
 * verified and whether it made the user, which then has the choice of linking an old one.
 */
type EmailRegistrationProps = {
    config: AuthPagesConfig,
    callbackUrl: AppHref,
    trustedFeideEmail: string | null,
    createdByFeideLoginOnOmegawebNext: boolean,
}

function ConfirmationSent({ email }: { email: string }) {
    const pickText = usePickText()
    return <p>{pickText(texts.confirmationSentTo(email))}</p>
}

/** Goes on to the registration once the email is verified, which a trusted Feide email is at once. */
function RegisterWhenVerified({ members: { Step }, props: { config, callbackUrl } }: Submitter.BodyOf<
    typeof emailRegistrationConfig,
    EmailRegistrationProps
>) {
    const { push } = useSiteRouter()
    return <Step afterSave={({ verified }) => {
        if (verified) push(authLinks(config).register({ callbackUrl }), { servedOn: 'auth-domain' })
    }} />
}
