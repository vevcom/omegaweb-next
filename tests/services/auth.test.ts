import { Session } from '@/auth/session/Session'
import { Smorekopp } from '@/services/error'
import { prisma } from '@/prisma-pn-client-instance'
import { authOperations } from '@/services/auth/operations'
import { userOperations } from '@/services/users/operations'
import { generateJWT } from '@/lib/jwt/jwt'
import { JWT_ISSUER } from '@/lib/jwt/constants'
import { emailValidationExpiration } from '@/services/accountFlows/constants'
import { decryptAndComparePassword, hashAndEncryptPassword } from '@/auth/passwordHash'
import { userAccountKind } from '@/services/auth/accountFlows'
import { Site } from '@/lib/sites/site'
import { invalidateOneUserSessionData } from '@/services/auth/invalidateSession'
import { moveFeideAccountToUser } from '@/services/auth/feideAccounts/move'
import { userPrivateSelection } from '@/services/users/constants'
import { vevenMailAddressOperations } from '@/services/users/vevenMailAddress'
import { recordSentMail, testSession } from 'tests/utils'
import { describe, expect, test } from '@jest/globals'
import { sign } from 'jsonwebtoken'
import type { Permission } from '@/prisma-generated-pn-types'
import type { UserFiltered } from '@/services/users/types'

const OLD_PASSWORD = 'gammelt-passord-123'
const NEW_PASSWORD = 'nytt-passord-12345'

/**
 * A user whose user row and credentials were last changed an hour ago. Tokens are only valid if
 * issued after the last change, and their issue time is in whole seconds - so a user changed in
 * the same second as a token is issued would make that token look stale.
 */
async function createUserChangedAnHourAgo(username: string, { withPassword }: { withPassword: boolean }) {
    const user = await userOperations.create.internalCall({
        data: {
            email: `${username}@omega.ntnu.no`,
            firstname: 'Test',
            lastname: 'Testesen',
            username,
        },
    })

    const anHourAgo = new Date(Date.now() - 60 * 60 * 1000)

    if (withPassword) {
        await prisma.credentials.create({
            data: {
                user: { connect: { id: user.id } },
                passwordHash: await hashAndEncryptPassword(OLD_PASSWORD),
            },
        })
        await prisma.credentials.update({
            where: { userId: user.id },
            data: { credentialsUpdatedAt: anHourAgo },
        })
    }
    await prisma.user.update({ where: { id: user.id }, data: { updatedAt: anHourAgo } })

    return user
}

async function passwordMatches(userId: number, password: string) {
    const credentials = await prisma.credentials.findUniqueOrThrow({ where: { userId } })
    return decryptAndComparePassword(password, credentials.passwordHash)
}

const resetPassword = (token: string, password = NEW_PASSWORD) => authOperations.accountFlows.resetPassword({
    params: { token },
    data: { password, confirmPassword: password },
    session: Session.empty(),
})

const resetPasswordToken = (userId: number, expiresIn = 60 * 60, email?: string) =>
    generateJWT('resetpassword', { sub: userId, email }, expiresIn)

const verifyEmailToken = (userId: number, email: string, expiresIn = emailValidationExpiration) =>
    generateJWT('verifyemail', { sub: userId, email }, expiresIn)

describe('reset password', () => {
    test('a reset token is accepted and sets the new password', async () => {
        const user = await createUserChangedAnHourAgo('resetone', { withPassword: true })
        const token = resetPasswordToken(user.id)

        expect(await authOperations.accountFlows.verifyResetPasswordToken({ params: { token }, session: Session.empty() }))
            .toEqual({ accountId: user.id, email: null })

        await resetPassword(token)

        expect(await passwordMatches(user.id, NEW_PASSWORD)).toBe(true)
        expect(await passwordMatches(user.id, OLD_PASSWORD)).toBe(false)
    })

    test('a reset token can only be used once', async () => {
        const user = await createUserChangedAnHourAgo('resettwo', { withPassword: true })
        const token = resetPasswordToken(user.id)

        await resetPassword(token)

        await expect(authOperations.accountFlows.verifyResetPasswordToken({ params: { token }, session: Session.empty() }))
            .rejects.toThrow(new Smorekopp('JWT INVALID'))
        await expect(resetPassword(token, 'enda-et-passord-123'))
            .rejects.toThrow(new Smorekopp('JWT INVALID'))
        expect(await passwordMatches(user.id, NEW_PASSWORD)).toBe(true)
    })

    test('a reset token issued before the password was last changed is refused', async () => {
        const user = await createUserChangedAnHourAgo('resetthree', { withPassword: true })
        const token = resetPasswordToken(user.id)

        await userOperations.updatePassword.internalCall({
            params: { id: user.id },
            data: { password: NEW_PASSWORD, confirmPassword: NEW_PASSWORD },
        })

        await expect(resetPassword(token, 'enda-et-passord-123'))
            .rejects.toThrow(new Smorekopp('JWT INVALID'))
        expect(await passwordMatches(user.id, NEW_PASSWORD)).toBe(true)
    })

    test('a reset gives a user without a password their first one and verifies the address', async () => {
        const user = await createUserChangedAnHourAgo('resetfirst', { withPassword: false })

        await resetPassword(resetPasswordToken(user.id, 60 * 60, user.email))

        expect(await passwordMatches(user.id, NEW_PASSWORD)).toBe(true)
        const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
        expect(stored.emailVerified).toBeInstanceOf(Date)
    })

    test('a reset link sent to an address the user has since left sets no password', async () => {
        const user = await createUserChangedAnHourAgo('resetotheremail', { withPassword: false })

        await expect(resetPassword(resetPasswordToken(user.id, 60 * 60, 'resetotheremail-gammel@example.com')))
            .rejects.toThrow(new Smorekopp('JWT INVALID'))

        const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, include: { credentials: true } })
        expect(stored.credentials).toBeNull()
        expect(stored.emailVerified).toBeNull()
    })

    test('an expired reset token is refused', async () => {
        const user = await createUserChangedAnHourAgo('resetfour', { withPassword: true })
        const token = resetPasswordToken(user.id, -60)

        await expect(resetPassword(token)).rejects.toThrow(new Smorekopp('JWT EXPIRED'))
        expect(await passwordMatches(user.id, OLD_PASSWORD)).toBe(true)
    })

    test('a token issued for something else is refused', async () => {
        const user = await createUserChangedAnHourAgo('resetfive', { withPassword: true })
        const token = verifyEmailToken(user.id, user.email)

        await expect(resetPassword(token)).rejects.toThrow(new Smorekopp('JWT INVALID'))
        expect(await passwordMatches(user.id, OLD_PASSWORD)).toBe(true)
    })

    test('a token not signed with the secret of the site is refused', async () => {
        const user = await createUserChangedAnHourAgo('resetsix', { withPassword: true })
        const token = sign({ sub: user.id }, 'not-the-secret-of-the-site', {
            audience: 'resetpassword',
            algorithm: 'HS256',
            issuer: JWT_ISSUER,
            expiresIn: 60 * 60,
        })

        await expect(resetPassword(token)).rejects.toThrow(new Smorekopp('JWT INVALID'))
        expect(await passwordMatches(user.id, OLD_PASSWORD)).toBe(true)
    })
})

describe('verify email', () => {
    test('a verification token confirms the address it was issued for', async () => {
        const user = await createUserChangedAnHourAgo('verifyone', { withPassword: false })
        expect(user.emailVerified).toBeNull()

        const verified = await authOperations.accountFlows.verifyEmail({
            params: { token: verifyEmailToken(user.id, user.email) },
            session: Session.empty(),
        })

        expect(verified.email).toBe(user.email)
        const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
        expect(stored.emailVerified).toBeInstanceOf(Date)
    })

    test('a verification token for a new address moves the user onto it, verified', async () => {
        const user = await createUserChangedAnHourAgo('verifytwo', { withPassword: false })

        await authOperations.accountFlows.verifyEmail({
            params: { token: verifyEmailToken(user.id, 'verifytwo-ny@example.com') },
            session: Session.empty(),
        })

        const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
        expect(stored.email).toBe('verifytwo-ny@example.com')
        expect(stored.emailVerified).toBeInstanceOf(Date)
    })

    test('a verification token outlives changes to the user that are not a verification', async () => {
        const user = await createUserChangedAnHourAgo('verifyunrelated', { withPassword: false })
        const token = verifyEmailToken(user.id, user.email)

        // What every Feide login does to the user.
        await invalidateOneUserSessionData(prisma, user.id)

        await authOperations.accountFlows.verifyEmail({ params: { token }, session: Session.empty() })
        const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
        expect(stored.emailVerified).toBeInstanceOf(Date)
    })

    test('a verification token for an address another user has is refused as a duplicate', async () => {
        const user = await createUserChangedAnHourAgo('verifytaken', { withPassword: false })
        const otherUser = await createUserChangedAnHourAgo('verifytakenother', { withPassword: false })

        await expect(authOperations.accountFlows.verifyEmail({
            params: { token: verifyEmailToken(user.id, otherUser.email) },
            session: Session.empty(),
        })).rejects.toThrow(new Smorekopp('DUPLICATE'))

        const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
        expect(stored.email).toBe(user.email)
        expect(stored.emailVerified).toBeNull()
    })

    test('a verification token is refused once an email was verified after it was issued', async () => {
        const user = await createUserChangedAnHourAgo('verifythree', { withPassword: false })
        const firstToken = verifyEmailToken(user.id, 'verifythree-forste@example.com')
        const secondToken = verifyEmailToken(user.id, 'verifythree-andre@example.com')

        await authOperations.accountFlows.verifyEmail({ params: { token: firstToken }, session: Session.empty() })

        // Both tokens were issued before the first was used, so neither may be used again.
        await expect(authOperations.accountFlows.verifyEmail({ params: { token: secondToken }, session: Session.empty() }))
            .rejects.toThrow(new Smorekopp('JWT INVALID'))
        await expect(authOperations.accountFlows.verifyEmail({ params: { token: firstToken }, session: Session.empty() }))
            .rejects.toThrow(new Smorekopp('JWT INVALID'))

        const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
        expect(stored.email).toBe('verifythree-forste@example.com')
    })

    test('an expired verification token is refused', async () => {
        const user = await createUserChangedAnHourAgo('verifyfour', { withPassword: false })

        await expect(authOperations.accountFlows.verifyEmail({
            params: { token: verifyEmailToken(user.id, user.email, -60) },
            session: Session.empty(),
        })).rejects.toThrow(new Smorekopp('JWT EXPIRED'))

        const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
        expect(stored.emailVerified).toBeNull()
    })

    test('a reset password token cannot verify an email', async () => {
        const user = await createUserChangedAnHourAgo('verifyfive', { withPassword: false })

        await expect(authOperations.accountFlows.verifyEmail({
            params: { token: resetPasswordToken(user.id) },
            session: Session.empty(),
        })).rejects.toThrow(new Smorekopp('JWT INVALID'))

        const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
        expect(stored.emailVerified).toBeNull()
    })
})

describe('archived users', () => {
    const archive = (userId: number) => prisma.user.update({ where: { id: userId }, data: { archived: true } })

    test('an archived user gets no reset password mail', async () => {
        const user = await createUserChangedAnHourAgo('archivedresetmail', { withPassword: true })
        await archive(user.id)
        const sentMail = recordSentMail()

        await userAccountKind.sendResetPasswordMail(user.email, Site.OMEGAWEB)

        expect(sentMail).not.toHaveBeenCalled()
    })

    test('a reset token of an archived user is refused', async () => {
        const user = await createUserChangedAnHourAgo('archivedresettoken', { withPassword: true })
        const token = resetPasswordToken(user.id)
        await archive(user.id)

        await expect(resetPassword(token)).rejects.toThrow(new Smorekopp('NOT FOUND'))
        expect(await passwordMatches(user.id, OLD_PASSWORD)).toBe(true)
    })

    test('an archived migrated user cannot be claimed by a Feide login', async () => {
        const feideUser = await prisma.user.create({
            data: {
                username: 'archivedclaimer',
                email: 'archivedclaimer@stud.ntnu.no',
                createdByFeideLoginOnOmegawebNext: true,
                bioParagraph: { create: {} },
                ledgerAccount: { create: { type: 'USER' } },
                feideAccount: { create: {
                    id: 'archived-claimer-sub',
                    email: 'archivedclaimer@stud.ntnu.no',
                    expiresAt: new Date(),
                    issuedAt: new Date(),
                } },
            },
        })
        const createMigratedUser = (username: string, archived: boolean) => prisma.user.create({
            data: {
                username,
                email: `${username}@omega.ntnu.no`,
                archived,
                bioParagraph: { create: {} },
                ledgerAccount: { create: { type: 'USER' } },
            },
        })
        const archivedUser = await createMigratedUser('archivedmigrated', true)
        const activeUser = await createMigratedUser('activemigrated', false)
        const sentMail = recordSentMail()
        const claim = (usernameOrEmail: string) => authOperations.sendLinkFeideAccountEmail.internalCall({
            params: { userId: feideUser.id, site: 'OMEGAWEB' },
            data: { usernameOrEmail },
        })

        await claim(archivedUser.username)
        expect(sentMail).not.toHaveBeenCalled()

        await claim(activeUser.username)
        expect(sentMail).toHaveBeenCalledWith(expect.objectContaining({ to: activeUser.email }))
    })
})

describe('linking a Feide account to a migrated user', () => {
    /** A duplicate user a Feide login created, which then finished registering with a password. */
    async function createFinishedDuplicate(username: string) {
        const user = await prisma.user.create({
            data: {
                username,
                email: `${username}@stud.ntnu.no`,
                createdByFeideLoginOnOmegawebNext: true,
                acceptedTerms: new Date(),
                bioParagraph: { create: {} },
                ledgerAccount: { create: { type: 'USER' } },
                feideAccount: { create: {
                    id: `${username}-sub`,
                    email: `${username}@stud.ntnu.no`,
                    expiresAt: new Date(),
                    issuedAt: new Date(),
                } },
            },
        })
        await prisma.credentials.create({
            data: {
                userId: user.id,
                username: user.username,
                email: user.email,
                passwordHash: await hashAndEncryptPassword(OLD_PASSWORD),
            },
        })
        return user
    }

    const createMigratedUser = (username: string) => prisma.user.create({
        data: {
            username,
            email: `${username}@omega.ntnu.no`,
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
    })

    const giveDefaultAddress = (userId: number) =>
        vevenMailAddressOperations.internal.createDefault.internalCall({ params: { id: userId } })

    test('a user claiming their migrated user may not shed a duplicate that finished registering', async () => {
        const duplicate = await createFinishedDuplicate('finishedselfclaim')
        const migrated = await createMigratedUser('selfclaimtarget')

        await expect(moveFeideAccountToUser(prisma, { fromUserId: duplicate.id, toUserId: migrated.id }))
            .rejects.toThrow(new Smorekopp('BAD PARAMETERS'))
        expect(await prisma.feideAccount.findUnique({ where: { userId: duplicate.id } })).not.toBeNull()
    })

    test('an administrator merges a duplicate that finished registering', async () => {
        const duplicate = await createFinishedDuplicate('finishedadminmerge')
        const migrated = await createMigratedUser('adminmergetarget')

        await authOperations.adminLinkFeideAccount.internalCall({
            data: { fromUsername: duplicate.username, toUsername: migrated.username },
        })

        const feideAccount = await prisma.feideAccount.findUniqueOrThrow({ where: { id: 'finishedadminmerge-sub' } })
        expect(feideAccount.userId).toBe(migrated.id)
        expect(await prisma.user.findUnique({ where: { id: duplicate.id } })).toBeNull()
        expect(await prisma.credentials.findUnique({ where: { userId: duplicate.id } })).toBeNull()
    })

    test('the mail address of the duplicate goes with it, and the migrated user keeps their own', async () => {
        const duplicate = await createFinishedDuplicate('addressedduplicate')
        const migrated = await createMigratedUser('addressedtarget')
        const duplicateAddress = await giveDefaultAddress(duplicate.id)
        const migratedAddress = await giveDefaultAddress(migrated.id)

        await moveFeideAccountToUser(prisma, {
            fromUserId: duplicate.id, toUserId: migrated.id, allowFinishedRegistration: true,
        })

        expect(await prisma.mailAddress.findUnique({ where: { address: duplicateAddress } })).toBeNull()
        expect(await prisma.mailAddress.findUnique({ where: { address: migratedAddress } })).not.toBeNull()
        expect(await giveDefaultAddress(migrated.id)).toBe(migratedAddress)
    })

    test('a migrated user without a mail address may be given the one the duplicate had', async () => {
        const duplicate = await createFinishedDuplicate('andre.merged')
        const migrated = await createMigratedUser('andré.merged')
        const duplicateAddress = await giveDefaultAddress(duplicate.id)

        await moveFeideAccountToUser(prisma, {
            fromUserId: duplicate.id, toUserId: migrated.id, allowFinishedRegistration: true,
        })

        expect(await giveDefaultAddress(migrated.id)).toBe(duplicateAddress)
    })
})

describe('who may link a Feide login to a migrated user', () => {
    const sessionOf = (user: UserFiltered | null, permissions: Permission[] = []) =>
        testSession({ memberships: [], permissions, user })

    /** A user a Feide login just created, which has not finished registering. */
    const createFreshFeideUser = (username: string) => prisma.user.create({
        data: {
            username,
            email: `${username}@stud.ntnu.no`,
            createdByFeideLoginOnOmegawebNext: true,
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
            feideAccount: { create: {
                id: `${username}-sub`,
                email: `${username}@stud.ntnu.no`,
                expiresAt: new Date(),
                issuedAt: new Date(),
            } },
        },
        select: userPrivateSelection,
    })

    const createMigratedUser = (username: string) => prisma.user.create({
        data: {
            username,
            email: `${username}@omega.ntnu.no`,
            bioParagraph: { create: {} },
            ledgerAccount: { create: { type: 'USER' } },
        },
        select: userPrivateSelection,
    })

    const linkClaims = (fresh: UserFiltered, target: UserFiltered) => ({
        sub: target.id,
        feideUserId: fresh.id,
        feideAccountId: `${fresh.username}-sub`,
        feideName: 'Ny Feide',
        feideEmail: `${fresh.username}@stud.ntnu.no`,
    })

    const feideAccountHolder = async (fresh: UserFiltered) =>
        (await prisma.feideAccount.findUniqueOrThrow({ where: { id: `${fresh.username}-sub` } })).userId

    test('the link mail is asked for by the fresh user themself, not another user or a visitor', async () => {
        const fresh = await createFreshFeideUser('askslinkmail')
        const other = await createFreshFeideUser('asksforanother')
        const target = await createMigratedUser('linkmailtarget')
        const sentMail = recordSentMail()
        const ask = (session: ReturnType<typeof sessionOf>) => authOperations.sendLinkFeideAccountEmail({
            params: { userId: fresh.id, site: 'OMEGAWEB' },
            data: { usernameOrEmail: target.username },
            session,
        })

        await expect(ask(sessionOf(other))).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        await expect(ask(sessionOf(null))).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
        expect(sentMail).not.toHaveBeenCalled()

        expect(await ask(sessionOf(fresh))).toBe(target.username)
        expect(sentMail).toHaveBeenCalledWith(expect.objectContaining({ to: target.email }))
    })

    test('how a Feide login was matched is read by the user themself, not another user or a visitor', async () => {
        const fresh = await createFreshFeideUser('readsownmatch')
        const other = await createFreshFeideUser('readsanothermatch')
        const read = (session: ReturnType<typeof sessionOf>) => authOperations.readFeideLoginMatch({
            params: { userId: fresh.id },
            session,
        })

        await expect(read(sessionOf(other))).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        await expect(read(sessionOf(null))).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
        expect(await read(sessionOf(fresh))).toEqual({
            feideEmail: 'readsownmatch@stud.ntnu.no',
            feideEmailTrustedAsVerified: true,
            createdByFeideLoginOnOmegawebNext: true,
        })
    })

    test('the token alone links: a visitor reads and confirms it, and is told whose user the login is now', async () => {
        const fresh = await createFreshFeideUser('linkedbytoken')
        const target = await createMigratedUser('linkedbytokentarget')
        const token = generateJWT('linkfeideaccount', linkClaims(fresh, target), 60 * 60)

        expect(await authOperations.verifyLinkFeideAccountToken({ params: { token }, session: sessionOf(null) }))
            .toEqual({ targetUsername: target.username, feideName: 'Ny Feide', feideEmail: 'linkedbytoken@stud.ntnu.no' })
        expect(await authOperations.linkFeideAccount({ params: { token }, session: sessionOf(null) }))
            .toEqual({ username: target.username })

        expect(await feideAccountHolder(fresh)).toBe(target.id)
        expect(await prisma.user.findUnique({ where: { id: fresh.id } })).toBeNull()
    })

    test('an altered, foreign, expired or spent token links nothing', async () => {
        const fresh = await createFreshFeideUser('linkedbybadtoken')
        const target = await createMigratedUser('linkedbybadtokentarget')
        const claims = linkClaims(fresh, target)
        const token = generateJWT('linkfeideaccount', claims, 60 * 60)
        const link = (badToken: string) =>
            authOperations.linkFeideAccount({ params: { token: badToken }, session: sessionOf(null) })
        const verify = (badToken: string) =>
            authOperations.verifyLinkFeideAccountToken({ params: { token: badToken }, session: sessionOf(null) })
        const altered = `${token.slice(0, -2)}${token.endsWith('AA') ? 'BB' : 'AA'}`
        const foreign = generateJWT('resetpassword', claims, 60 * 60)
        const expired = generateJWT('linkfeideaccount', claims, -60)

        for (const badToken of [altered, foreign]) {
            await expect(verify(badToken)).rejects.toThrow(new Smorekopp('JWT INVALID'))
            await expect(link(badToken)).rejects.toThrow(new Smorekopp('JWT INVALID'))
        }
        await expect(verify(expired)).rejects.toThrow(new Smorekopp('JWT EXPIRED'))
        await expect(link(expired)).rejects.toThrow(new Smorekopp('JWT EXPIRED'))
        expect(await feideAccountHolder(fresh)).toBe(fresh.id)

        await link(token)
        await expect(link(token)).rejects.toThrow(new Smorekopp('NOT FOUND'))
        expect(await feideAccountHolder(fresh)).toBe(target.id)
    })

    test('only a users admin merges a duplicate, and is told whose user the login is now', async () => {
        const duplicate = await createFreshFeideUser('adminmergedduplicate')
        const target = await createMigratedUser('adminmergedtarget')
        const merge = (session: ReturnType<typeof sessionOf>) => authOperations.adminLinkFeideAccount({
            data: { fromUsername: duplicate.username, toUsername: target.username },
            session,
        })

        await expect(merge(sessionOf(duplicate))).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        await expect(merge(sessionOf(duplicate, ['USERS_USE']))).rejects.toThrow(new Smorekopp('UNAUTHORIZED'))
        await expect(merge(sessionOf(null))).rejects.toThrow(new Smorekopp('UNAUTHENTICATED'))
        expect(await feideAccountHolder(duplicate)).toBe(duplicate.id)

        expect(await merge(sessionOf(target, ['USERS_ADMIN']))).toEqual({ username: target.username })
        expect(await feideAccountHolder(duplicate)).toBe(target.id)
    })
})
