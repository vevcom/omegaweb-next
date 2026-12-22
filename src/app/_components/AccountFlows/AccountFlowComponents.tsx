'use client'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'
import useDomainContext from '@/hooks/useDomainContext'
import { accountFlowsContract } from '@/services/accountFlows/contract'
import type { VerifiedAccount } from '@/services/accountFlows/contract'
import type { AppHref } from '@/lib/sites/href'
import type { SiteName } from '@/lib/sites/site'
import type { Awaitable } from '@/lib/awaitable'
import type { ReactNode } from 'react'

export const SendResetPasswordEmailSubmitter = Submitter.fromContract(
    { entry: accountFlowsContract.sendResetPasswordEmail },
    ({ Field, Result }) => <>
        <Field kind="string" name="email" label="E-post" />
        <Form.SubmitButton>Send e-post</Form.SubmitButton>
        <Result>
            {email => <p>{email === undefined ? '' : `
                Hvis e-posten finnes i databasen, har vi sendt en e-post til ${email} med instruksjoner for
                å nullstille passordet. Det kan ta noen minutter før den kommer fram.`}</p>}
        </Result>
    </>,
)

const resetPasswordConfig = {
    entry: accountFlowsContract.resetPassword,
    navigateOnSuccess: (saved: unknown, after: AppHref | null) => after,
}

export const ResetPasswordSubmitter = Submitter.fromContract(
    resetPasswordConfig,
    members => (props: ResetPasswordProps) => <>
        <members.Field kind="password" name="password" label="Passord" />
        <members.Field kind="password" name="confirmPassword" label="Bekreft passord" />
        <SignInWhenChosen members={members} props={props} />
    </>,
)

export const VerifyEmailSubmitter = Submitter.fromContract(
    { entry: accountFlowsContract.verifyEmail },
    ({ Result }) => ({ verified }: VerifyEmailProps) => <Result>
        {account => (account === undefined
            ? <>
                <h2 className="text-base-content">Bekreft e-postadressen din</h2>
                <Form.SubmitButton>Bekreft</Form.SubmitButton>
            </>
            : verified(account)
        )}
    </Result>,
)

/**
 * The frontend's counterpart of `implementAccountFlows`, with what differs between the kinds: the site of the
 * mail, the password form's title and button, what follows a chosen password and what a verified email shows.
 * Each component is given the kind's client capabilities of the flows and implements the form it mounts. `Mount` is
 * what each is given besides its own props such as the token, like the config of the site's pages it is rendered on.
 */
export function implementAccountFlowComponents<Mount extends object = object>({
    site,
    resetPasswordForm,
    afterPasswordChosen,
    EmailVerified,
}: AccountFlowComponentsConfig<Mount>) {
    function SendResetPasswordEmailForm({ capabilities, mount }: {
        capabilities: BoundAccountFlowCapabilities,
        mount: Mount,
    }) {
        const submitter = Submitter.setCapability(
            SendResetPasswordEmailSubmitter,
            ClientCapabilities.under(capabilities, 'sendResetPasswordEmail'),
        )
        return <Form.Form
            submitter={Submitter.bind(submitter, { params: { site: site(mount) } })}
            title="Glemt passord"
            submitButton={false}
        />
    }

    function ResetPasswordForm({ capabilities, mount, token, email }: {
        capabilities: BoundAccountFlowCapabilities,
        mount: Mount,
        token: string,
        email: string | null,
    }) {
        const submitter = Submitter.setCapability(
            ResetPasswordSubmitter,
            ClientCapabilities.under(capabilities, 'resetPassword'),
        )
        return <Form.Form
            submitter={Submitter.bind(submitter, { params: { token } })}
            title={resetPasswordForm.title}
            submitText={resetPasswordForm.submitText}
            navigateWith={'navigate' in afterPasswordChosen ? afterPasswordChosen.navigate(mount) : null}
            props={{ email, signingIn: 'signIn' in afterPasswordChosen ? afterPasswordChosen : null }}
        />
    }

    /** The form until the email is verified, and then what the kind shows of the account, in its place. */
    function VerifyEmail({ capabilities, mount, token }: {
        capabilities: BoundAccountFlowCapabilities,
        mount: Mount,
        token: string,
    }) {
        const submitter = Submitter.setCapability(
            VerifyEmailSubmitter,
            ClientCapabilities.under(capabilities, 'verifyEmail'),
        )
        return <Form.Form
            submitter={Submitter.bind(submitter, { params: { token } })}
            submitButton={false}
            props={{ verified: account => <EmailVerified {...mount} account={account} /> }}
        />
    }

    return { SendResetPasswordEmailForm, ResetPasswordForm, VerifyEmail } as const
}

/** The capabilities of a kind's implementation of `accountFlowsContract`, of the flows its forms submit. */
type BoundAccountFlowCapabilities = ClientCapabilities.Of<
    typeof accountFlowsContract,
    'resetPassword' | 'sendResetPasswordEmail' | 'verifyEmail'
>

type AccountFlowComponentsConfig<Mount> = {
    site: (mount: Mount) => SiteName,
    resetPasswordForm: { title: string, submitText: string },
    afterPasswordChosen: AfterPasswordChosen<Mount>,
    EmailVerified: (props: NoInfer<{ account: VerifiedAccount } & Mount>) => ReactNode,
}

type AfterPasswordChosen<Mount> = { navigate: (mount: Mount) => AppHref } | SignInAfterPasswordChosen

type SignInAfterPasswordChosen = {
    /** Signs in with the email the link was sent to and the password chosen. True when signed in. */
    signIn: (email: string, password: string) => Awaitable<boolean>,
    signedIn: AppHref,
    /** Also where to go when the link carries no email to sign in with. */
    signInFailed: AppHref,
}

/** The email the link was sent to, and the signing in that follows a chosen password, for a kind that signs in. */
type ResetPasswordProps = { email: string | null, signingIn: SignInAfterPasswordChosen | null }

/** What the kind shows of the account once its email is verified. */
type VerifyEmailProps = { verified: (account: VerifiedAccount) => ReactNode }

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
            window.location.href = domainContext.resolveHref(signedIn ? signingIn.signedIn : signingIn.signInFailed)
        }}
    />
}
