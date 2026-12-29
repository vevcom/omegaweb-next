import '@ow-server-only'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma } from '@/prisma-pn-client-instance'
import { comparePasswordOrNone } from '@/auth/passwordHash'

/**
 * The company user an email and a password sign in as, null when they sign in as no one: no active
 * company user has the email, the company user has yet to choose a password, or the password is
 * wrong. The caller is told nothing of which, so the login cannot be used to learn who is registered.
 * A password is compared in every case, so neither can how long the answer takes.
 */
export async function companyUserIdOfCredentials(email: string, password: string): Promise<number | null> {
    const companyUser = await prisma8Of(prisma).orm.public.CompanyUser
        .where({ email: email.trim().toLowerCase(), active: true })
        .select('id')
        .include('credentials', credentials => credentials.select('passwordHash'))
        .first()
    const matches = await comparePasswordOrNone(password, companyUser?.credentials?.passwordHash)
    return matches && companyUser ? companyUser.id : null
}
