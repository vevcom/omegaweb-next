'use client'
import { RegisterSubmitter } from './RegistrationSubmitters'
import { texts } from '@/pageKits/auth/texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import useDomainContext from '@/hooks/useDomainContext'
import { ssoStartHref } from '@/auth/sso/links'
import type { User } from '@/prisma-generated-pn-types'
import type { AuthPagesConfig } from '@/pageKits/auth/config'
import type { AppHref } from '@/lib/sites/href'

type PropTypes = {
    config: AuthPagesConfig,
    userData: Pick<User, 'id' | 'username' | 'allergies' | 'sex'>,
    callbackUrl: AppHref,
}

export default function RegistrationForm({ config, userData, callbackUrl: callbackAppPath }: PropTypes) {
    // NextAuth sends the browser there once signed in with the new password: the start route, which
    // takes the session to the domain the page is on. It must be a url of the domain the visitor is on.
    const callbackUrl = useDomainContext().resolveHref(ssoStartHref(callbackAppPath))

    return <Form.Form
        submitter={Submitter.bind(RegisterSubmitter, {
            params: { id: userData.id },
            authorizerData: { userId: userData.id },
        })}
        title={texts.extraUserInformation}
        submitText={texts.completeRegistration}
        defaultValues={{ allergies: userData.allergies ?? '', sex: userData.sex }}
        props={{ config, username: userData.username, callbackUrl }}
    />
}
