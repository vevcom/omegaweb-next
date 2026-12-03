'use client'
import { RegisterField, RegisterStep, RegisterSubmitter } from './registrationSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { sexConfig } from '@/services/users/constants'
import { authLinks } from '@/pageKits/auth/links'
import { Sex, type User } from '@/prisma-generated-pn-types'
import useDomainContext from '@/hooks/useDomainContext'
import { ssoStartHref } from '@/auth/sso/links'
import { signIn } from 'next-auth/react'
import type { AuthPagesConfig } from '@/pageKits/auth/config'
import type { AppHref } from '@/lib/sites/href'

const sexOptions = Object.values(Sex).map(sex => ({
    value: sex,
    label: sexConfig[sex].label
}))

type PropTypes = {
    config: AuthPagesConfig,
    userData: Pick<User, 'id' | 'username' | 'allergies' | 'sex'>,
    callbackUrl: AppHref,
}

export default function RegistrationForm({ config, userData, callbackUrl: callbackAppPath }: PropTypes) {
    // NextAuth sends the browser there once signed in with the new password: the start route, which
    // takes the session to the domain the page is on. It must be a url of the domain the visitor is on.
    const callbackUrl = useDomainContext().resolveHref(ssoStartHref(callbackAppPath))

    return <RegisterSubmitter
        params={{ id: userData.id }}
        authorizerData={{ userId: userData.id }}
        title="Ekstra brukerinformasjon"
        submitText="Fullfør registrering"
        defaultValues={{ allergies: userData.allergies ?? '', sex: userData.sex }}
    >
        <RegisterField kind="string" name="allergies" label="Allergier / diett" />
        <RegisterField kind="password" name="password" label="Passord" />
        <RegisterField kind="password" name="confirmPassword" label="Gjenta passord" />
        {config.asksSex && <RegisterField kind="select" name="sex" label="Kjønn" options={sexOptions} />}
        <RegisterField kind="boolean" name="imageConsent" label="Jeg samtykker til å bli tatt bilde av" />
        {config.accountNotice && <Form.Text>
            <p className="p-2 border-l-3 border-primary">{config.accountNotice}</p>
        </Form.Text>}
        <RegisterField
            kind="linkedBox"
            name="acceptedTerms"
            label="Jeg godtar"
            link={{ href: authLinks(config).terms(), text: 'vilkårene og personvernerklæringen' }}
        />
        <RegisterStep
            // Not awaited, so the check mark shows while the browser signs in and leaves.
            afterSave={(registered, { password }) => {
                void signIn('credentials', {
                    username: userData.username,
                    password,
                    redirect: true,
                    callbackUrl,
                })
            }}
        />
    </RegisterSubmitter>
}
