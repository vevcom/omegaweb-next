import '@ow-server-only'
import VevenAdapter from './VevenAdapter'
import { feideLoginMayLinkByEmail } from './feideEmailLinking'
import { loginReachesArchivedUser } from './archivedUsers'
import { compressJwt, decompressJwt } from './jwtCompression'
import { companySessionTokenOf, sessionTokenOf, standingSessionToken } from './sessionToken'
import { COMPANY_CREDENTIALS_PROVIDER, authorizeCompanyCredentials } from './companyCredentials'
import { comparePasswordOrNone } from '@/auth/passwordHash'
import FeideProvider from '@/lib/feide/feideProvider'
import { fetchStudyProgrammeRealmsFromFeide } from '@/lib/feide/api'
import {
    inferClassFromStudyProgrammes,
    inferOmegaMembershipFromStudyProgrammes,
    updateUserStudyProgrammes,
} from '@/lib/feide/userRoutines'
import { loggableError } from '@/prisma/errorCode'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { prisma } from '@/prisma-pn-client-instance'
import { feideAccountOperations } from '@/services/auth/feideAccounts/operations'
import logger from '@/lib/logger'
import CredentialsProvider from 'next-auth/providers/credentials'
import { encode, decode } from 'next-auth/jwt'
import type { AuthOptions } from 'next-auth'
import type { Provider } from 'next-auth/providers/index'
import type { DomainContext } from '@/lib/sites/context'

export const authOptions: AuthOptions = {
    providers: [
        CredentialsProvider({
            name: 'Credentials',
            credentials: {
                username: { label: 'Username', type: 'text' },
                password: { label: 'Password', type: 'password' },
            },
            authorize: async (credentials) => {
                if (!credentials?.username || !credentials.password) return null

                // Sign in with email insted of username

                // This should be an action
                const userCredentials = await prisma8Of(prisma).orm.public.Credentials
                    .where({ username: credentials.username.toLowerCase() })
                    .select('userId', 'passwordHash')
                    .first()

                const passwordMatch = await comparePasswordOrNone(credentials.password, userCredentials?.passwordHash)

                if (!userCredentials || !passwordMatch) return null

                // Said only to one who knows the password. NextAuth hands the message of what is thrown here to
                // the login form as its error.
                if (await loginReachesArchivedUser(prisma, { userId: userCredentials.userId })) {
                    throw new Error('UserArchived')
                }

                return { id: String(userCredentials.userId) }
            }
        }),
        CredentialsProvider({
            id: COMPANY_CREDENTIALS_PROVIDER,
            name: 'Company credentials',
            credentials: {
                email: { label: 'Email', type: 'text' },
                password: { label: 'Password', type: 'password' },
            },
            authorize: authorizeCompanyCredentials,
        }),
        FeideProvider({
            clientId: process.env.FEIDE_CLIENT_ID ?? 'no_id',
            clientSecret: process.env.FEIDE_CLIENT_SECRET ?? 'no_secret',
        }),
    ],
    session: {
        strategy: 'jwt'
    },
    jwt: {
        async encode(params) {
            params.token = await compressJwt(params.token)
            return encode(params)
        },

        async decode(params) {
            const decodedToken = await decode(params)
            const token = decodedToken && await decompressJwt(decodedToken)
            return token && standingSessionToken(token)
        },
    },
    callbacks: {
        async signIn({ user, account, profile }) {
            // A company user is no user: there is none to be archived, and no Feide account to link.
            if (account?.provider === COMPANY_CREDENTIALS_PROVIDER) return true

            const isFeide = account?.provider === 'feide'
            const reachesArchivedUser = await loginReachesArchivedUser(prisma, isFeide
                ? { feideAccountId: account.providerAccountId, email: profile?.email }
                : { userId: Number(user.id) })
            if (reachesArchivedUser) return '/login?error=UserArchived'

            if (!isFeide) return true
            const accessToken = account.access_token
            const mayLink = await feideLoginMayLinkByEmail(prisma, {
                providerAccountId: account.providerAccountId,
                email: profile?.email,
                readRealms: async () => (accessToken ? fetchStudyProgrammeRealmsFromFeide(accessToken) : []),
            })
            return mayLink ? true : '/login?error=FeideEmailInUse'
        },
        session({ session, token }) {
            session.user = token.user
            session.companyUser = token.companyUser
            session.permissions = token.permissions
            session.memberships = token.memberships
            return session
        },
        async jwt({ account, profile, token, trigger, user }) {
            switch (trigger) {
                case 'signUp':
                case 'signIn': {
                    if (account?.provider === COMPANY_CREDENTIALS_PROVIDER) {
                        logger.info('Company log in', { companyUserId: user.id })
                        return companySessionTokenOf(Number(user.id))
                    }
                    if (account?.provider === 'feide') {
                        if (!account.access_token) {
                            // Should never happen.
                            throw new Error('Account has no access token!')
                        }

                        if (profile?.email) {
                            await feideAccountOperations.updateEmail.internalCall({
                                params: { feideAccountId: account.providerAccountId },
                                data: { email: profile.email },
                            })
                        }

                        const userId = user ? Number(user.id) : token.user?.id
                        if (userId === undefined) throw new Error('A Feide login names no user')

                        const studyProgrammes = await updateUserStudyProgrammes(userId, account.access_token)
                        await inferClassFromStudyProgrammes(userId, studyProgrammes)
                        await inferOmegaMembershipFromStudyProgrammes(userId)
                    }
                    logger.info('Log in', { userName: user.username, userId: user.id })
                    break
                }
                // Trigger is undefined for subsequent calls, whose token `decode` has given as it is good now.
                case undefined: {
                    return token
                }
                // There exists a third trigger 'update' which we don't support.
                default: {
                    throw new Error(`Got unsupported trigger in jwt callback. Trigger: ${trigger}`)
                }
            }

            // The 'user' object will only be set when the trigger is 'signIn'.
            // We also have to type convert 'user.id' because the default next
            // auth type for it is different from our model.
            const userId = user ? Number(user.id) : token.user?.id
            if (userId === undefined) throw new Error('A session token of a user login names no user')

            const provider = account?.provider

            if (provider !== 'credentials' && provider !== 'feide') {
                throw new Error(`Got unsupported provider. Provider: ${provider}`)
            }

            return sessionTokenOf(userId, provider)
        }
    },
    // No newUser page: serverPage sends a user who has not registered to the register page of the
    // site they are on, which NextAuth could not pick.
    pages: {
        signIn: '/login',
        signOut: '/logout',
    },
    adapter: VevenAdapter(prisma),
    logger: {
        error(code, thrown) {
            const metadata = loggableError(thrown)
            // When in development mode JWT are invalidated at each restart,
            // thus producing a lot of noise in both the logs and in the browser.
            // Therefore, we log these as warnings instead of errors.
            if (code === 'JWT_SESSION_ERROR') {
                logger.warn(`NextAuth error: ${code}`, { code, metadata })
            } else {
                logger.error(`NextAuth error: ${code}`, { code, metadata })
            }
        },
        warn(code) {
            logger.warn(`NextAuth warning: ${code}`, { code })
        },
        // No debug hook, on purpose. next-auth calls one whenever it is given, whatever its `debug`
        // option says, and hands it the tokens Feide returns (access and ID token), the user's Feide
        // profile and the PKCE, state and nonce values of every sign-in - credentials and personal
        // data that would end up in the log files.
    }
}

/** The logins NextAuth offers on a domain: all of them on the auth domain, and none on any other. */
export function loginProvidersOn(context: DomainContext): Provider[] {
    return context.isAuthDomain() ? authOptions.providers : []
}
