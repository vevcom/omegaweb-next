'use client'
import { careerRoutes } from '@/app/(careers)/routes'
import SiteLink from '@/components/SiteLink/SiteLink'

export default function CompanyUserEmailVerified({ account }: { account: { email: string } }) {
    return <>
        <h1>E-postadressen er bekreftet</h1>
        <p>Du logger inn med {account.email} fra nå av.</p>
        <SiteLink to={careerRoutes.frontpage}>Fortsett</SiteLink>
    </>
}
