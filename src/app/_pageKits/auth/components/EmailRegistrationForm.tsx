'use client'
import LinkOwUserForm from './LinkOwUserForm'
import { EmailRegistrationSubmitter } from './EmailRegistrationSubmitters'
import { texts } from '@/pageKits/auth/texts'
import { usePickText } from '#pickText'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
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
    const pickText = usePickText()
    // Only a trusted Feide email is taken without a verification mail, so that is the one offered.
    const trustedFeideEmail = feideLoginMatch?.feideEmailTrustedAsVerified ? feideLoginMatch.feideEmail : null

    const welcome = <>
        <h1>{pickText(texts.welcomeTo(config.siteName))}</h1>
        {config.accountNotice && <p className="p-2 border-l-3 border-primary">{pickText(config.accountNotice)}</p>}
    </>

    const emailForm = <Form.Form
        submitter={Submitter.bind(EmailRegistrationSubmitter, {
            params: { id: user.id, site: config.site },
            authorizerData: { userId: user.id },
        })}
        defaultValues={{ email: trustedFeideEmail ?? user.email }}
        title={feideLoginMatch?.createdByFeideLoginOnOmegawebNext ? texts.createNewUser : texts.setEmail}
        submitButton={false}
        props={{
            config,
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
            <h1>{pickText(texts.foundYourUser)}</h1>
            <p className="p-2 border-l-3 border-primary">
                {pickText(texts.feideLinkedToOldUser(feideLoginMatch.feideEmail))}{' '}
                <strong>{user.firstname} {user.lastname} ({user.username})</strong>
                {user.email === feideLoginMatch.feideEmail && pickText(texts.sinceEmailMatched)}.{' '}
                {pickText(texts.everythingComesAlong)}
            </p>
            <p>{pickText(texts.notYou)}</p>
            {emailForm}
        </>
    }

    return <>
        {welcome}
        <p className="p-2 border-l-3 border-primary">
            {pickText(texts.foundNoOldUser(feideLoginMatch.feideEmail))}
        </p>
        <div className="w-full">
            {emailForm}
        </div>
        <div className={dividerClassName}>{pickText(texts.or)}</div>
        <div className="w-full">
            <LinkOwUserForm site={config.site} userId={user.id} title={texts.linkExistingUser} />
        </div>
    </>
}
