'use client'
import { texts } from '@/pageKits/auth/texts'
import { usePickText } from '#pickText'
import { authCapabilities } from '@/capabilities/auth/capabilities'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { AppHref } from '@/lib/sites/href'

export const ConfirmLinkOwUserSubmitter = Submitter.fromCapability(
    { capability: authCapabilities.linkFeideAccount },
    ({ Result }) => ({ loginPath, linkRequest }: ConfirmLinkOwUserProps) => <Result>
        {linked => (linked === undefined ? <LinkRequest {...linkRequest} /> : <Linked loginPath={loginPath} />)}
    </Result>,
)

function LinkRequest({ targetUsername, feideName, feideEmail }: ConfirmLinkOwUserProps['linkRequest']) {
    const pickText = usePickText()
    return <>
        <h2 className="text-base-content">{pickText(texts.confirmLinking)}</h2>
        <Form.Text className="text-m">
            {pickText(texts.aboutToLinkFeide)} <strong>{feideName} ({feideEmail})</strong>{' '}
            {pickText(texts.toYourOldUser)} <strong>{targetUsername}</strong>. {pickText(texts.canThenLogInAsYou)}
        </Form.Text>
        <Form.Text className="text-m font-bold">{texts.doNotConfirmIfNotYours}</Form.Text>
        <Form.Text className="text-m">{texts.temporaryUserDeleted}</Form.Text>
        <Form.SubmitButton>{texts.linkFeideToThisUser}</Form.SubmitButton>
    </>
}

function Linked({ loginPath }: Pick<ConfirmLinkOwUserProps, 'loginPath'>) {
    const pickText = usePickText()
    return <>
        <h1>{pickText(texts.userLinked)}</h1>
        <p>{pickText(texts.logInAgainAfterLinking)}</p>
        <SiteLink href={loginPath}>{texts.toLogin}</SiteLink>
    </>
}

/** Where to sign in again once linked, and what is linked to what. */
export type ConfirmLinkOwUserProps = {
    loginPath: AppHref,
    linkRequest: {
        targetUsername: string,
        feideName: string,
        feideEmail: string,
    },
}
