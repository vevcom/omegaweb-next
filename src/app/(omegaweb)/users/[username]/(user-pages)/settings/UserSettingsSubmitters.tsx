'use client'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { appHref } from '@/lib/sites/href'
import { sexConfig, relationshipStatusConfig } from '@/services/users/constants'
import { RelationshipStatus, Sex } from '@/prisma-generated-pn-types'
import type { UserNavPath } from '@/app/(omegaweb)/users/[username]/userNavDef'

const sexOptions = Object.values(Sex).map(sex => ({
    value: sex,
    label: sexConfig[sex].label
}))

const relationshipOptions = Object.values(RelationshipStatus).map(relationshipStatus => ({
    value: relationshipStatus,
    label: relationshipStatusConfig[relationshipStatus].label
}))

export const UpdateUserSubmitter = Submitter.fromCapability({
    capability: userCapabilities.update,
    // The user's pages live under the username, so a new one moves them.
    navigateOnSuccess: (saved, path: UserNavPath, user) => appHref(`/users/${user.username}/${path}`),
}, ({ Field }) => <>
    <Field kind="string" label="Fornavn" name="firstname" />
    <Field kind="string" label="Etternavn" name="lastname" />
    <Field kind="string" label="Brukernavn" name="username" />
</>)

export const UpdateUserProfileSubmitter = Submitter.fromCapability(
    { capability: userCapabilities.updateProfile },
    ({ Field }) => ({ emailDomain }: { emailDomain: string | undefined }) => <>
        <Form.Text>
            <p>Har du andre brukerinnstillinger du ønsker å endre? Kontakt HS på hs@{emailDomain}</p>
        </Form.Text>
        <Field kind="string" label="Mobilnummer" name="mobile" />
        <Field kind="string" label="Allergier / diett" name="allergies" />
        <Field kind="dropdown" label="Kjønn" name="sex" options={sexOptions} />
        <Field kind="string" label="Sivilstatus" name="relationshipStatusText" />
        <Field
            kind="dropdown"
            label="Sivilstatus"
            name="relationshipStatus"
            options={relationshipOptions}
        />
        <Field kind="boolean" label="Jeg samtykker til å bli tatt bilde av" name="imageConsent" />
    </>,
)
