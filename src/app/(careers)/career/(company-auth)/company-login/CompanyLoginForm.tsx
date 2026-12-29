'use client'
import { texts } from '@/app/(careers)/career/(company-auth)/texts'
import { usePickText } from '#pickText'
import { texts as authTexts } from '@/pageKits/auth/texts'
import { texts as flowTexts } from '@/components/AccountFlows/texts'
import { careerSignInUrl, signInAsCompanyUser } from '@/app/(careers)/career/(company-auth)/companyLogin'
import { careersAuthLinks } from '@/app/(careers)/career/(auth)/links'
import { careersAuthPages } from '@/app/(careers)/career/(auth)/config'
import { careerLinks } from '@/app/(careers)/links'
import TextInput from '@/UI/TextInput'
import SubmitButton from '@/UI/SubmitButton'
import SiteLink from '@/components/SiteLink/SiteLink'
import LoginSwitch from '@/components/LoginSwitch/LoginSwitch'
import { useSession } from '@/auth/session/useSession'
import { useState } from 'react'
import type { CompanyLoginError } from '@/app/(careers)/career/(company-auth)/companyLogin'
import type { LanguageText } from '@/lib/languages'
import type { FormEvent } from 'react'
import type { AppHref } from '@/lib/sites/href'

const errorMessages: Record<CompanyLoginError, LanguageText> = {
    CredentialsSignin: texts.wrongCredentials,
    Default: authTexts.somethingWentWrong,
}

/**
 * The login of a company user: email and password, and nothing else. It is only offered to a
 * visitor who is not signed in, as a user or as a company user. It lands on `callbackUrl`, a page
 * of the career site, or on the frontpage without one.
 */
export default function CompanyLoginForm({ callbackUrl }: { callbackUrl: AppHref | null }) {
    const pickText = usePickText()
    const session = useSession()
    const landOn = careerSignInUrl(callbackUrl ?? careerLinks.frontpage())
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
        const signedInAs = user?.username ?? (companyUser && `${companyUser.firstname} ${companyUser.lastname}`)
        if (signedInAs) {
            return <>
                <h1>{pickText(texts.companyLogin)}</h1>
                <p>
                    {pickText(authTexts.alreadyLoggedInAs(signedInAs))}
                    {user && ` ${pickText(texts.logOutToLogInAsCompanyUser)}`}
                </p>
                <a href={landOn}>{pickText(authTexts.continue)}</a>
                <SiteLink href={careersAuthLinks.logout()}>{authTexts.logOut}</SiteLink>
            </>
        }
    }

    return <>
        <LoginSwitch
            names={careersAuthPages.secondLogin.names}
            current="second"
            otherHref={careersAuthLinks.login({ callbackUrl: callbackUrl ?? undefined })}
        />
        <h1>{pickText(texts.companyLogin)}</h1>
        {/* POST, so a submit before the page is hydrated never puts the password in the url. */}
        <form method="post" onSubmit={handleSignIn}>
            <TextInput className="max-w-[unset] mb-4" label={flowTexts.email} name="email" type="text" />
            <TextInput className="max-w-[unset] mb-4" label={flowTexts.password} name="password" type="password" />
            <SubmitButton
                color="primary"
                className="w-full!"
                pending={pending}
                success={signedIn}
                generalErrors={error ? [{ message: errorMessages[error] }] : undefined}
            >
                {authTexts.logIn}
            </SubmitButton>
        </form>

        <SiteLink
            href={careerLinks.companyForgotPassword()}
            servedOn="auth-domain"
            className="self-start my-4 text-s"
        >
            {authTexts.forgotPasswordQuestion}
        </SiteLink>

        <p className="text-s text-base-content/80">
            {pickText(texts.howNewUsersStart)}
        </p>
    </>
}
