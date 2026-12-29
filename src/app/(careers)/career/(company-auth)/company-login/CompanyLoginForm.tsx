'use client'
import { careerSignInUrl, signInAsCompanyUser } from '@/app/(careers)/career/(company-auth)/companyLogin'
import { careerRoutes } from '@/app/(careers)/routes'
import { careersAuthRoutes } from '@/app/(careers)/career/(auth)/routes'
import { companyForgotPasswordRoutes } from '@/app/(careers)/career/(company-auth)/company-forgot-password/routes'
import { careersAuthPages } from '@/app/(careers)/career/(auth)/config'
import { signInHref } from '@/pageKits/auth/flowHrefs'
import TextInput from '@/UI/TextInput'
import SubmitButton from '@/UI/SubmitButton'
import SiteLink from '@/components/SiteLink/SiteLink'
import LoginSwitch from '@/components/LoginSwitch/LoginSwitch'
import { useSession } from '@/auth/session/useSession'
import { companyUserLib } from '@/services/careers/companies/users/lib'
import { useState } from 'react'
import type { CompanyLoginError } from '@/app/(careers)/career/(company-auth)/companyLogin'
import type { FormEvent } from 'react'
import type { AppHref } from '@/lib/sites/href'

const errorMessages: Record<CompanyLoginError, string> = {
    CredentialsSignin: 'Feil e-post eller passord.',
    Default: 'Noe gikk galt. Prøv igjen.',
}

/**
 * The login of a company user: email and password, and nothing else. It is only offered to a
 * visitor who is not signed in, as a user or as a company user. It lands on `callbackUrl`, a page
 * of the career site, or on the frontpage without one.
 */
export default function CompanyLoginForm({ callbackUrl }: { callbackUrl: AppHref | null }) {
    const session = useSession()
    const landOn = careerSignInUrl(callbackUrl ?? careerRoutes.frontpage.href)
    const [error, setError] = useState<CompanyLoginError | null>(null)
    const [pending, setPending] = useState(false)
    const [signedIn, setSignedIn] = useState(false)

    async function handleSignIn(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        if (pending || signedIn) return

        const formData = new FormData(event.currentTarget)
        setPending(true)
        setError(null)
        const email = formData.get('email')
        const password = formData.get('password')
        const failure = typeof email === 'string' && typeof password === 'string'
            ? await signInAsCompanyUser(email, password)
            : 'CredentialsSignin'
        setPending(false)
        if (failure) {
            setError(failure)
            return
        }
        setSignedIn(true)
        // A full load, so every server component renders with the new session.
        window.location.href = landOn
    }

    if (!session.loading && !pending && !signedIn) {
        const { user, companyUser } = session.session
        const signedInAs = user?.username ?? (companyUser && companyUserLib.fullName(companyUser))
        if (signedInAs) {
            return <>
                <h1>Bedriftsinnlogging</h1>
                <p>
                    Du er allerede logget inn som {signedInAs}.
                    {user && ' Logg ut for å logge inn som en bedriftsbruker.'}
                </p>
                <a href={landOn}>Fortsett</a>
                <SiteLink to={careersAuthRoutes.logout}>Logg ut</SiteLink>
            </>
        }
    }

    return <>
        <LoginSwitch
            names={careersAuthPages.config.secondLogin.names}
            current="second"
            otherHref={signInHref(careersAuthPages, { callbackUrl: callbackUrl ?? undefined })}
        />
        <h1>Bedriftsinnlogging</h1>
        {/* POST, so a submit before the page is hydrated never puts the password in the url. */}
        <form method="post" onSubmit={handleSignIn}>
            <TextInput className="max-w-[unset] mb-4" label="E-post" name="email" type="text" />
            <TextInput className="max-w-[unset] mb-4" label="Passord" name="password" type="password" />
            <SubmitButton
                color="primary"
                className="w-full!"
                pending={pending}
                success={signedIn}
                generalErrors={error ? [{ message: errorMessages[error] }] : undefined}
            >
                Logg inn
            </SubmitButton>
        </form>

        <SiteLink
            to={companyForgotPasswordRoutes.page}
            servedOn="auth-domain"
            className="self-start my-4 text-s"
        >
            Glemt passord?
        </SiteLink>

        <p className="text-s text-base-content/80">
            En ny bedriftsbruker får en e-post fra Contactor eller fra en administrator i bedriften med en
            lenke for å velge passord.
        </p>
    </>
}
