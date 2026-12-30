'use client'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { authPageKit } from '@/pageKits/auth/kit'
import useSiteRouter from '@/hooks/useSiteRouter'
import type { AuthPages } from '@/pageKits/auth/config'
import type { AppHref } from '@/lib/sites/href'

const emailRegistrationConfig = { capability: userCapabilities.registerNewEmail }

export const EmailRegistrationSubmitter = Submitter.fromCapability(
    emailRegistrationConfig,
    members => (props: EmailRegistrationProps) => <>
        {props.createdByFeideLoginOnOmegawebNext && <Form.Text><p>
            Velg dette hvis du aldri hadde bruker på gamle Omegaveven.
        </p></Form.Text>}
        <Form.Text><p>
            Skriv inn e-posten du vil bruke. Du kan bruke NTNU-e-posten din,
            men vær oppmerksom på at du mister tilgangen til den når du er ferdig med å studere.
        </p></Form.Text>
        <Form.Text>{props.trustedFeideEmail ? <p>
            Feide-e-posten din ({props.trustedFeideEmail}) er allerede bekreftet. Beholder du den,
            trenger du ikke å bekrefte noe. Velger du en annen e-post, sender vi en bekreftelseslenke dit.
        </p> : <p>
            Vi sender en bekreftelseslenke til e-posten du velger.
        </p>}</Form.Text>
        <members.Field kind="string" name="email" label="E-post" />
        <Form.SubmitButton.Styled>Lagre e-post</Form.SubmitButton.Styled>
        <members.Result>{result => result && !result.verified && <p>
            For å bekrefte at dette er din e-post har vi sendt en e-post til {result.email}.
            Følg instruksjonene i e-posten for å fullføre registreringen.
        </p>}</members.Result>
        <RegisterWhenVerified members={members} props={props} />
    </>,
)

/**
 * The pages of the site and where the registration goes on to, and of a Feide login, the email it trusts as
 * verified and whether it made the user, which then has the choice of linking an old one.
 */
type EmailRegistrationProps = {
    pages: AuthPages,
    callbackUrl: AppHref,
    trustedFeideEmail: string | null,
    createdByFeideLoginOnOmegawebNext: boolean,
}

/** Goes on to the registration once the email is verified, which a trusted Feide email is at once. */
function RegisterWhenVerified({ members: { Step }, props: { pages, callbackUrl } }: Submitter.BodyOf<
    typeof emailRegistrationConfig,
    EmailRegistrationProps
>) {
    const { push } = useSiteRouter()
    return <Step afterSave={({ verified }) => {
        if (verified) push(authPageKit.routes(pages).register.query({ callbackUrl }), { servedOn: 'auth-domain' })
    }} />
}
