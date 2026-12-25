import '@ow-server-only'
import { companyUserIdOfCredentials } from '@/services/careers/companies/users/auth/credentials'

/** The id of the login of company users among NextAuth's providers, and the provider a company session names. */
export const COMPANY_CREDENTIALS_PROVIDER = 'company-credentials'

/** The `authorize` of the company login: the company user an email and a password sign in as, null for wrong credentials. */
export async function authorizeCompanyCredentials(
    credentials: Record<'email' | 'password', string> | undefined,
): Promise<{ id: string } | null> {
    if (!credentials?.email || !credentials.password) return null
    const companyUserId = await companyUserIdOfCredentials(credentials.email, credentials.password)
    return companyUserId === null ? null : { id: String(companyUserId) }
}
