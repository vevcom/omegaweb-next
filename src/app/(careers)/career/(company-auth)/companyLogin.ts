import { ssoStartHref } from '@/auth/sso/links'
import { DomainContext } from '@/lib/sites/context'
import { Site } from '@/lib/sites/site'
import { signIn } from 'next-auth/react'
import type { AppHref } from '@/lib/sites/href'

export type CompanyLoginError = 'CredentialsSignin' | 'AlreadySignedIn' | 'Default'

const knownErrors: readonly string[] = ['CredentialsSignin', 'AlreadySignedIn']

/**
 * Signs a company user in on the auth domain, which the browser must be on, with their email and
 * password, through the provider NextAuth has for them. Returns null when they are signed in, and what went wrong
 * otherwise.
 */
export async function signInAsCompanyUser(email: string, password: string): Promise<CompanyLoginError | null> {
    try {
        // Without the redirect, a failed attempt never navigates.
        const result = await signIn('company-credentials', { email, password, redirect: false })
        if (result?.ok && !result.error) return null
        return knownErrors.includes(result?.error ?? '') ? result?.error as CompanyLoginError : 'Default'
    } catch {
        // NextAuth does not catch a sign-in request that fails on the network.
        return 'Default'
    }
}

/** The start route on the domain the career site is served on, which gets the session held here and lands on `page`. */
export function careerSignInUrl(page: AppHref): string {
    return `${DomainContext.originOfSite(Site.CAREERS)}${ssoStartHref(page)}`
}
