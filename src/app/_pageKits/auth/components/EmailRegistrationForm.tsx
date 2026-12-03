'use client'
import LinkOwUserForm from './LinkOwUserForm'
import {
    EmailRegistrationField,
    EmailRegistrationResult,
    EmailRegistrationStep,
    EmailRegistrationSubmitter,
} from './emailRegistrationSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { authLinks } from '@/pageKits/auth/links'
import useSiteRouter from '@/hooks/useSiteRouter'
import type { AuthPagesConfig } from '@/pageKits/auth/config'
import type { UserFiltered } from '@/services/users/types'
import type { AppHref } from '@/lib/sites/href'

type PropTypes = {
    config: AuthPagesConfig,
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

export default function EmailRegistrationForm({ config, user, feideLoginMatch, callbackUrl }: PropTypes) {
    // Only a trusted Feide email is taken without a verification mail, so that is the one offered.
    const trustedFeideEmail = feideLoginMatch?.feideEmailTrustedAsVerified ? feideLoginMatch.feideEmail : null

    const welcome = <>
        <h1>Velkommen til {config.siteName}!</h1>
        {config.accountNotice && <p className="p-2 border-l-3 border-primary">{config.accountNotice}</p>}
    </>

    const emailForm = <EmailRegistrationSubmitter
        params={{ id: user.id, site: config.site }}
        authorizerData={{ userId: user.id }}
        defaultValues={{ email: trustedFeideEmail ?? user.email }}
        title={feideLoginMatch?.createdByFeideLoginOnOmegawebNext ? 'A: Opprett ny bruker' : 'Sett e-posten din'}
        submitButton={false}
    >
        {feideLoginMatch?.createdByFeideLoginOnOmegawebNext && <Form.Text><p>
            Velg dette hvis du aldri hadde bruker på gamle Omegaveven.
        </p></Form.Text>}
        <Form.Text><p>
            Skriv inn e-posten du vil bruke. Du kan bruke NTNU-e-posten din,
            men vær oppmerksom på at du mister tilgangen til den når du er ferdig med å studere.
        </p></Form.Text>
        <Form.Text>{trustedFeideEmail ? <p>
            Feide-e-posten din ({trustedFeideEmail}) er allerede bekreftet. Beholder du den,
            trenger du ikke å bekrefte noe. Velger du en annen e-post, sender vi en bekreftelseslenke dit.
        </p> : <p>
            Vi sender en bekreftelseslenke til e-posten du velger.
        </p>}</Form.Text>
        <EmailRegistrationField kind="string" name="email" label="E-post" />
        <Form.SubmitButton>Lagre e-post</Form.SubmitButton>
        <EmailRegistrationResult>{result => result && !result.verified && <p>
            For å bekrefte at dette er din e-post har vi sendt en e-post til {result.email}.
            Følg instruksjonene i e-posten for å fullføre registreringen.
        </p>}</EmailRegistrationResult>
        <RegisterWhenVerified config={config} callbackUrl={callbackUrl} />
    </EmailRegistrationSubmitter>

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
                brukeren din fra gamle Omegaveven, <strong>{user.firstname} {user.lastname}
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
            <LinkOwUserForm site={config.site} userId={user.id} title="B: Koble til eksisterende bruker" />
        </div>
    </>
}

/** Goes on to the registration once the email is verified, which a trusted Feide email is at once. */
function RegisterWhenVerified({ config, callbackUrl }: { config: AuthPagesConfig, callbackUrl: AppHref }) {
    const { push } = useSiteRouter()
    return <EmailRegistrationStep afterSave={({ verified }) => {
        if (verified) push(authLinks(config).register({ callbackUrl }), { servedOn: 'auth-domain' })
    }} />
}
