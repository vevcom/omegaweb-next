'use client'
import { RegisterSubmitter } from './RegistrationSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import useDomainContext from '@/hooks/useDomainContext'
import { ssoStartHref } from '@/auth/sso/links'
import type { User } from '@/prisma-generated-pn-types'
import type { AuthPages } from '@/pageKits/auth/config'
import type { AppHref } from '@/lib/sites/href'

type PropTypes = {
    pages: AuthPages,
    userData: Pick<User, 'id' | 'username' | 'mobile' | 'allergies' | 'sex' | 'relationshipStatus'>,
    callbackUrl: AppHref,
}

export default function RegistrationForm({ pages, userData, callbackUrl: callbackAppPath }: PropTypes) {
    // NextAuth sends the browser there once signed in with the new password: the start route, which
    // takes the session to the domain the page is on. It must be a url of the domain the visitor is on.
    const callbackUrl = useDomainContext().resolveHref(ssoStartHref(callbackAppPath))

    return <Form.Form
        submitter={Submitter.bind(RegisterSubmitter, {
            params: { id: userData.id },
            authorizerData: { userId: userData.id },
        })}
        title="Ekstra brukerinformasjon"
        submitText="Fullfør registrering"
        defaultValues={{
            mobile: userData.mobile ?? '',
            allergies: userData.allergies ?? '',
            sex: userData.sex,
            relationshipStatus: userData.relationshipStatus,
        }}
        props={{ pages, username: userData.username, callbackUrl }}
    />
}
