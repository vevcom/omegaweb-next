'use client'
import { registrationKinds } from './RegistrationKinds'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { relationshipStatusConfig, sexConfig } from '@/services/users/constants'
import { termsHrefs } from '@/pageKits/auth/flowHrefs'
import { RelationshipStatus, Sex } from '@/prisma-generated-pn-types'
import { signIn } from 'next-auth/react'
import type { AuthPages } from '@/pageKits/auth/config'
import type { DomainContextResolvedHref } from '@/lib/sites/href'

const sexOptions = Object.values(Sex).map(sex => ({
    value: sex,
    label: sexConfig[sex].label
}))

const relationshipStatusOptions = Object.values(RelationshipStatus).map(relationshipStatus => ({
    value: relationshipStatus,
    label: relationshipStatusConfig[relationshipStatus].label
}))

export const RegisterSubmitter = Submitter.fromCapability(
    { capability: userCapabilities.register, kinds: registrationKinds },
    ({ Field, Step }) => ({ pages, username, callbackUrl }: RegisterProps) => <>
        <Field kind="string" name="mobile" label="Mobilnummer (valgfritt)" />
        <Field kind="string" name="allergies" label="Allergier / diett" />
        <Field kind="password" name="password" label="Passord" />
        <Field kind="password" name="confirmPassword" label="Gjenta passord" />
        {pages.config.asksSex && <Field kind="select" name="sex" label="Kjønn" options={sexOptions} />}
        {pages.config.asksRelationshipStatus && (
            <Field kind="select" name="relationshipStatus" label="Sivilstatus" options={relationshipStatusOptions} />
        )}
        <Field kind="boolean" name="imageConsent" label="Jeg samtykker til å bli tatt bilde av" />
        {pages.config.accountNotice && <Form.Text>
            <p className="p-2 border-l-3 border-primary">{pages.config.accountNotice}</p>
        </Form.Text>}
        <Field
            kind="linkedBox"
            name="acceptedTerms"
            label="Jeg godtar"
            link={{ href: termsHrefs[pages.mount.site], text: 'vilkårene og personvernerklæringen' }}
        />
        <Step
            // Not awaited, so the check mark shows while the browser signs in and leaves.
            afterSave={(registered, { password }) => {
                void signIn('credentials', {
                    username,
                    password,
                    redirect: true,
                    callbackUrl,
                })
            }}
        />
    </>,
)

/** The pages of the site, the user who signs in once registered, and where NextAuth sends the browser then. */
type RegisterProps = { pages: AuthPages, username: string, callbackUrl: DomainContextResolvedHref }
