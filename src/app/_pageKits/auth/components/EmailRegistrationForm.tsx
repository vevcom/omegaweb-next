'use client'
import LinkOwUserForm from './LinkOwUserForm'
import { EmailRegistrationSubmitter } from './EmailRegistrationSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { userLib } from '@/services/users/lib'
import type { AuthPages } from '@/pageKits/auth/config'
import type { UserFiltered } from '@/services/users/types'
import type { AppHref } from '@/lib/sites/href'

type PropTypes = {
    pages: AuthPages,
    user: UserFiltered,
    feideLoginMatch: {
        feideEmail: string,
        feideEmailTrustedAsVerified: boolean,
        createdByFeideLoginOnOmegawebNext: boolean,
    } | null,
    callbackUrl: AppHref,
}

// A rule on each side of the text.
const dividerClassName = `
    flex justify-center items-center my-2 text-base-content/80
    before:m-2 before:flex-1 before:h-0 before:border-b before:border-base-content/80
    after:m-2 after:flex-1 after:h-0 after:border-b after:border-base-content/80
`

export default function EmailRegistrationForm({ pages, user, feideLoginMatch, callbackUrl }: PropTypes) {
    // Only a trusted Feide email is taken without a verification mail, so that is the one offered.
    const trustedFeideEmail = feideLoginMatch?.feideEmailTrustedAsVerified ? feideLoginMatch.feideEmail : null

    const welcome = <>
        <h1>Velkommen til {pages.config.siteName}!</h1>
        {pages.config.accountNotice && <p className="p-2 border-l-3 border-primary">{pages.config.accountNotice}</p>}
    </>

    const emailForm = <Form.Form
        submitter={Submitter.bind(EmailRegistrationSubmitter, {
            params: { id: user.id, site: pages.mount.site },
            authorizerData: { userId: user.id },
        })}
        defaultValues={{ email: trustedFeideEmail ?? user.email }}
        title={feideLoginMatch?.createdByFeideLoginOnOmegawebNext ? 'A: Opprett ny bruker' : 'Sett e-posten din'}
        submitButton={false}
        props={{
            pages,
            callbackUrl,
            trustedFeideEmail,
            createdByFeideLoginOnOmegawebNext: feideLoginMatch?.createdByFeideLoginOnOmegawebNext ?? false,
        }}
    />

    if (!feideLoginMatch) {
        return <>
            {welcome}
            {emailForm}
        </>
    }

    if (!feideLoginMatch.createdByFeideLoginOnOmegawebNext) {
        return <>
            <h1>Vi fant brukeren din!</h1>
            <p className="p-2 border-l-3 border-primary">
                Feide-innloggingen din ({feideLoginMatch.feideEmail}) er koblet til den eksisterende
                brukeren din fra gamle Omegaveven, <strong>{userLib.fullName(user)}
                ({user.username})</strong>{user.email === feideLoginMatch.feideEmail && ', fordi e-posten stemte'}.
                Alt som hørte til den gamle brukeren din følger med.
            </p>
            <p>
                Er ikke dette deg? Logg ut og ta kontakt med VevCom før du fortsetter.
            </p>
            {emailForm}
        </>
    }

    return <>
        {welcome}
        <p className="p-2 border-l-3 border-primary">
            Vi fant ingen bruker fra gamle Omegaveven med Feide-e-posten din
            ({feideLoginMatch.feideEmail}). Hadde du bruker der, var den trolig registrert med en annen
            e-post. Du har to valg:
        </p>
        <div className="w-full">
            {emailForm}
        </div>
        <div className={dividerClassName}>eller</div>
        <div className="w-full">
            <LinkOwUserForm site={pages.mount.site} userId={user.id} title="B: Koble til eksisterende bruker" />
        </div>
    </>
}
