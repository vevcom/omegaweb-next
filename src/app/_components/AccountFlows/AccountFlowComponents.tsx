'use client'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import useDomainContext from '@/hooks/useDomainContext'
import { accountFlowsContract } from '@/services/accountFlows/contract'
import type { VerifiedAccount } from '@/services/accountFlows/contract'
import type { AppHref } from '@/lib/sites/href'
import type { LanguageText } from '@/lib/languages'
import type { SiteName } from '@/lib/sites/site'
import type { Awaitable } from '@/lib/awaitable'
import type { ReactNode } from 'react'

export const SendResetPasswordEmailSubmitter = Submitter.fromContract(
    { entry: accountFlowsContract.sendResetPasswordEmail },
    ({ Field, Result }) => <>
        <Field kind="string" name="email" label={texts.email} />
        <Form.SubmitButton>{texts.sendEmail}</Form.SubmitButton>
        <Result>{email => <ResetEmailSent email={email} />}</Result>
    </>,
)

const resetPasswordConfig = {
    entry: accountFlowsContract.resetPassword,
    navigateOnSuccess: (saved: unknown, after: AppHref | null) => after,
}

export const ResetPasswordSubmitter = Submitter.fromContract(
    resetPasswordConfig,
    members => (props: ResetPasswordProps) => <>
        <members.Field kind="password" name="password" label={texts.password} />
        <members.Field kind="password" name="confirmPassword" label={texts.confirmPassword} />
        <SignInWhenChosen members={members} props={props} />
    </>,
)

export const VerifyEmailSubmitter = Submitter.fromContract(
    { entry: accountFlowsContract.verifyEmail },
    ({ Result }) => ({ verified }: VerifyEmailProps) => <Result>
        {account => (account === undefined
            ? <ConfirmEmail />
            : verified(account)
        )}
    </Result>,
)

/**
 * The frontend's counterpart of `implementAccountFlows`, with the kind's client capabilities of the flows and what
 * differs between the kinds: the site of the mail, the password form's title and button, what follows a chosen
 * password and what a verified email shows. Each form is given its capability once, here. `Mount` is what each
 * component is given besides its own props such as the token, like the config of the site's pages it is rendered on.
 */
export function implementAccountFlowComponents<Mount extends object = object>({
    capabilities,
    site,
    resetPasswordForm,
    afterPasswordChosen,
    EmailVerified,
}: AccountFlowComponentsConfig<Mount>) {
    const sendResetPasswordEmail = Submitter.setCapability(
        SendResetPasswordEmailSubmitter,
        ClientCapabilities.under(capabilities, 'sendResetPasswordEmail'),
    )
    const resetPassword = Submitter.setCapability(
        ResetPasswordSubmitter,
        ClientCapabilities.under(capabilities, 'resetPassword'),
    )
    const verifyEmail = Submitter.setCapability(VerifyEmailSubmitter, ClientCapabilities.under(capabilities, 'verifyEmail'))

    function SendResetPasswordEmailForm(mount: Mount) {
        return <Form.Form
            submitter={Submitter.bind(sendResetPasswordEmail, { params: { site: site(mount) } })}
            title={texts.forgotPassword}
            submitButton={false}
        />
    }

    function ResetPasswordForm(props: { token: string, email: string | null } & Mount) {
        return <Form.Form
            submitter={Submitter.bind(resetPassword, { params: { token: props.token } })}
            title={resetPasswordForm.title}
            submitText={resetPasswordForm.submitText}
            navigateWith={'navigate' in afterPasswordChosen ? afterPasswordChosen.navigate(props) : null}
            props={{ email: props.email, signingIn: 'signIn' in afterPasswordChosen ? afterPasswordChosen : null }}
        />
    }

    /** The form until the email is verified, and then what the kind shows of the account, in its place. */
    function VerifyEmail(props: { token: string } & Mount) {
        return <Form.Form
            submitter={Submitter.bind(verifyEmail, { params: { token: props.token } })}
            submitButton={false}
            props={{ verified: account => <EmailVerified {...props} account={account} /> }}
        />
    }

    return { SendResetPasswordEmailForm, ResetPasswordForm, VerifyEmail } as const
}

/** A kind's client capabilities of its implementation of `accountFlowsContract`, of the flows its forms submit. */
type AccountFlowCapabilities = ClientCapabilities.Of<
    typeof accountFlowsContract,
    'resetPassword' | 'sendResetPasswordEmail' | 'verifyEmail'
>

type AccountFlowComponentsConfig<Mount> = {
    capabilities: AccountFlowCapabilities,
    site: (mount: Mount) => SiteName,
    resetPasswordForm: { title: LanguageText, submitText: LanguageText },
    afterPasswordChosen: AfterPasswordChosen<Mount>,
    EmailVerified: (props: NoInfer<{ account: VerifiedAccount } & Mount>) => ReactNode,
}

type AfterPasswordChosen<Mount> = { navigate: (mount: Mount) => AppHref } | SignInAfterPasswordChosen

type SignInAfterPasswordChosen = {
    /** Signs in with the email the link was sent to and the password chosen. True when signed in. */
    signIn: (email: string, password: string) => Awaitable<boolean>,
    /** The address to load once signed in, asked for then, since it may be on another domain than the page's. */
    signedIn: () => string,
    /** Also where to go when the link carries no email to sign in with. */
    signInFailed: AppHref,
}

/** The email the link was sent to, and the signing in that follows a chosen password, for a kind that signs in. */
type ResetPasswordProps = { email: string | null, signingIn: SignInAfterPasswordChosen | null }

/** What the kind shows of the account once its email is verified. */
type VerifyEmailProps = { verified: (account: VerifiedAccount) => ReactNode }

function ResetEmailSent({ email }: { email: string | undefined }) {
    const pickText = usePickText()
    return <p>{email !== undefined && pickText(texts.resetEmailSentIfFound(email))}</p>
}

function ConfirmEmail() {
    const pickText = usePickText()
    return <>
        <h2 className="text-base-content">{pickText(texts.confirmYourEmail)}</h2>
        <Form.SubmitButton>{texts.confirm}</Form.SubmitButton>
    </>
}

/**
 * For a kind that signs in once the password is saved: signs in with the link's email and the password saved,
 * and loads where that leads. It never refuses, since the password is saved by then.
 */
function SignInWhenChosen({ members: { Step }, props: { email, signingIn } }: Submitter.BodyOf<
    typeof resetPasswordConfig,
    ResetPasswordProps
>) {
    const domainContext = useDomainContext()
    if (!signingIn) return null
    return <Step
        afterSave={async (account, { password }) => {
            const signedIn = email !== null && await signingIn.signIn(email, password)
            // A full load, so every server component renders with the new session.
            window.location.href = signedIn ? signingIn.signedIn() : domainContext.resolveHref(signingIn.signInFailed)
        }}
    />
}
