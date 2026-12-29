'use client'
import { texts } from '@/app/(careers)/career/(company-auth)/texts'
import { usePickText } from '#pickText'
import { careerLinks } from '@/app/(careers)/links'
import { texts as authTexts } from '@/pageKits/auth/texts'
import SiteLink from '@/components/SiteLink/SiteLink'

export default function CompanyUserEmailVerified({ account }: { account: { email: string } }) {
    const pickText = usePickText()
    return <>
        <h1>{pickText(texts.emailConfirmed)}</h1>
        <p>{pickText(texts.youNowLogInWith(account.email))}</p>
        <SiteLink href={careerLinks.frontpage()}>{authTexts.continue}</SiteLink>
    </>
}
