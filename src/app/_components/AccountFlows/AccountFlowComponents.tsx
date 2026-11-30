'use client'
import { Form } from '@/components/Form/Declared/Form'
import useDomainContext from '@/hooks/useDomainContext'
import { accountFlowsContract } from '@/services/accountFlows/contract'
import { useEffect, useRef } from 'react'
import type { ImplementedCapabilities } from '@/hooks/useCapability'
import type { AccountFlowRule, VerifiedAccount } from '@/services/accountFlows/contract'
import type { AppHref } from '@/lib/sites/href'
import type { SiteName } from '@/lib/sites/site'
import type { Awaitable } from '@/lib/awaitable'
import type { ReactNode } from 'react'

export const {
    Submitter: SendResetPasswordEmailSubSubmitter,
    Field: SendResetPasswordEmailField,
    Result: SendResetPasswordEmailResult,
} = Form.SubSubmitter({
    subContract: accountFlowsContract.sendResetPasswordEmail,
})

export const {
    Submitter: ResetPasswordSubSubmitter,
    Field: ResetPasswordField,
    Values: ChosenValues,
    useResult: useChosen,
} = Form.SubSubmitter({
    subContract: accountFlowsContract.resetPassword,
    navigateOnSuccess: (saved, after: AppHref | null) => after,
})

export const { Submitter: VerifyEmailSubSubmitter, Result: VerifyEmailResult } = Form.SubSubmitter({
    subContract: accountFlowsContract.verifyEmail,
})

/**
 * The frontend's counterpart of `implementAccountFlows`, from the capabilities of a kind's
 * implementation of `accountFlowsContract`, with what differs between the kinds. Each form is placed
 * inside the kind's submitter of it. `Mount` is what each component is given besides its own props
 * such as the token, like the config of the site's pages it is rendered on.
 */
export function implementAccountFlowComponents<Mount extends object = object>({
    capabilities,
    site,
    resetPasswordForm,
    afterPasswordChosen,
    EmailVerified,
}: AccountFlowComponentsConfig<Mount>) {
    const SendResetPasswordEmailSubmitter = SendResetPasswordEmailSubSubmitter.implement(capabilities.sendResetPasswordEmail)
    const ResetPasswordSubmitter = ResetPasswordSubSubmitter.implement(capabilities.resetPassword)
    const VerifyEmailSubmitter = VerifyEmailSubSubmitter.implement(capabilities.verifyEmail)

    function SendResetPasswordEmailForm(mount: Mount) {
        return <SendResetPasswordEmailSubmitter>
            <SendResetPasswordEmailSubSubmitter params={{ site: site(mount) }} title="Glemt passord" submitButton={false}>
                <SendResetPasswordEmailField kind="string" name="email" label="E-post" />
                <Form.SubmitButton>Send e-post</Form.SubmitButton>
                <SendResetPasswordEmailResult>
                    {email => <p>{email === undefined ? '' : `
                        Hvis e-posten finnes i databasen, har vi sendt en e-post til ${email} med instruksjoner for
                        å nullstille passordet. Det kan ta noen minutter før den kommer fram.`}</p>}
                </SendResetPasswordEmailResult>
            </SendResetPasswordEmailSubSubmitter>
        </SendResetPasswordEmailSubmitter>
    }

    function ResetPasswordForm(props: {
        token: string,
        email: string | null,
    } & Mount) {
        return <ResetPasswordSubmitter>
            <ResetPasswordSubSubmitter
                params={{ token: props.token }}
                title={resetPasswordForm.title}
                submitText={resetPasswordForm.submitText}
                navigateWith={'navigate' in afterPasswordChosen ? afterPasswordChosen.navigate(props) : null}
            >
                <ResetPasswordField kind="password" name="password" label="Passord" />
                <ResetPasswordField kind="password" name="confirmPassword" label="Bekreft passord" />
                {'signIn' in afterPasswordChosen && <ChosenValues of={['password']} saved>
                    {([password]) => <SignInWhenChosen
                        email={props.email}
                        password={password}
                        signingIn={afterPasswordChosen}
                    />}
                </ChosenValues>}
            </ResetPasswordSubSubmitter>
        </ResetPasswordSubmitter>
    }

    /** The form until the email is verified, and then what the kind shows of the account, in its place. */
    function VerifyEmail(props: { token: string } & Mount) {
        return <VerifyEmailSubmitter>
            <VerifyEmailSubSubmitter params={{ token: props.token }} submitButton={false}>
                <VerifyEmailResult>
                    {account => (account === undefined
                        ? <>
                            <h2 className="text-base-content">Bekreft e-postadressen din</h2>
                            <Form.SubmitButton>Bekreft</Form.SubmitButton>
                        </>
                        : <EmailVerified {...props} account={account} />
                    )}
                </VerifyEmailResult>
            </VerifyEmailSubSubmitter>
        </VerifyEmailSubmitter>
    }

    return { SendResetPasswordEmailForm, ResetPasswordForm, VerifyEmail } as const
}

/** The capabilities of a kind's implementation of `accountFlowsContract`, as `defineCapabilities` gives them on its key. */
export type AccountFlowCapabilities = ImplementedCapabilities<
    typeof accountFlowsContract,
    'resetPassword' | 'sendResetPasswordEmail' | 'verifyEmail',
    AccountFlowRule
>

type AccountFlowComponentsConfig<Mount> = {
    capabilities: AccountFlowCapabilities,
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

/** Once the password is saved, signs in with the link's email and the password saved, and loads where that leads. */
function SignInWhenChosen({ email, password, signingIn }: {
    email: string | null,
    password: string | undefined,
    signingIn: SignInAfterPasswordChosen,
}) {
    const chosen = useChosen()
    const domainContext = useDomainContext()
    const signedInAfter = useRef<typeof chosen>(undefined)

    useEffect(() => {
        if (chosen === undefined || signedInAfter.current === chosen) return
        signedInAfter.current = chosen
        void (async () => {
            const signedIn = email !== null && typeof password === 'string' && await signingIn.signIn(email, password)
            // A full load, so every server component renders with the new session.
            window.location.href = domainContext.resolveHref(signedIn ? signingIn.signedIn : signingIn.signInFailed)
        })()
    }, [chosen, password, email, signingIn, domainContext])

    return null
}
