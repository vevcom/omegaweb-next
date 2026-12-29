'use client'
import { registrationKinds } from './RegistrationKinds'
import { texts } from '@/pageKits/auth/texts'
import { texts as flowTexts } from '@/components/AccountFlows/texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { sexConfig } from '@/services/users/constants'
import { authLinks } from '@/pageKits/auth/links'
import { Sex } from '@/prisma-generated-pn-types'
import { signIn } from 'next-auth/react'
import type { AuthPagesConfig } from '@/pageKits/auth/config'
import type { DomainContextResolvedHref } from '@/lib/sites/href'

const sexOptions = Object.values(Sex).map(sex => ({
    value: sex,
    label: sexConfig[sex].label
}))

export const RegisterSubmitter = Submitter.fromCapability(
    { capability: userCapabilities.register, kinds: registrationKinds },
    ({ Field, Step }) => ({ config, username, callbackUrl }: RegisterProps) => <>
        <Field kind="string" name="allergies" label={texts.allergies} />
        <Field kind="password" name="password" label={flowTexts.password} />
        <Field kind="password" name="confirmPassword" label={texts.repeatPassword} />
        {config.asksSex && <Field kind="select" name="sex" label={texts.sex} options={sexOptions} />}
        <Field kind="boolean" name="imageConsent" label={texts.imageConsent} />
        {config.accountNotice && (
            <Form.Text className="p-2 border-l-3 border-primary text-m">{config.accountNotice}</Form.Text>
        )}
        <Field
            kind="linkedBox"
            name="acceptedTerms"
            label={texts.iAccept}
            link={{ href: authLinks(config).terms(), text: texts.terms }}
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

/** The site's config, the user who signs in once registered, and where NextAuth sends the browser then. */
type RegisterProps = { config: AuthPagesConfig, username: string, callbackUrl: DomainContextResolvedHref }
