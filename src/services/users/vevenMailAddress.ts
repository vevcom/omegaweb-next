import '@ow-server-only'
import { userContract, userInternalContract } from './contract'
import { userPartitions } from './constants'
import { orNotFound } from '@/prisma/orNotFound'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { implementMailAddressOperations } from '@/services/mail/address/implement'
import { MAIL_ADDRESS_LOCAL_PART, MAIL_ADDRESS_LOCAL_PART_MAX_LENGTH } from '@/services/mail/address/schemas'
import { defineSubOperation } from '@/services/serviceOperation'
import { ServiceError } from '@/services/error'
import { DomainContext } from '@/lib/sites/context'
import { loadDomainConfig } from '@/lib/sites/loadDomainConfig'
import { Site } from '@/lib/sites/site'
import { spellPlainly } from '@/lib/usernames/spellPlainly'

/**
 * The veven mail address of a user: the address they have on our mail domains, see
 * services/mail/address, where the mail in their own mailbox on the mail server arrives. It is
 * not `User.email`, their private email, which is where they are reached and where the mail to
 * their veven address is sent on to.
 */

/** Room for the number that tells an address from one that is taken. */
const NUMBER_LENGTH = 4

/**
 * What stands before the @ of the address a user is given: their username, as far as an address
 * takes it. Letters with marks lose them, what an address does not take is left out, and a user
 * whose username leaves nothing is named by their id.
 */
export function defaultVevenMailAddressLocalPart(user: { id: number, username: string }): string {
    const spelled = spellPlainly(user.username)
        .replace(/[^a-z0-9._+-]/g, '')
        // An address takes one of . _ + - at a time, and none first or last.
        .replace(/[._+-]{2,}/g, separators => separators[0])
        .slice(0, MAIL_ADDRESS_LOCAL_PART_MAX_LENGTH - NUMBER_LENGTH)
        .replace(/^[._+-]|[._+-]$/g, '')
    return MAIL_ADDRESS_LOCAL_PART.test(spelled) ? spelled : `bruker${user.id}`
}

/** How many addresses are tried for a user before giving up. */
export const DEFAULT_VEVEN_MAIL_ADDRESS_ATTEMPTS = 10 ** NUMBER_LENGTH - 1

/**
 * The addresses a user may be given by default, in the order they are tried: their username, and
 * then with a number after it, from 2, for a user whose username is another's address or an
 * alias's.
 */
export function defaultVevenMailAddressLocalPartAt(user: { id: number, username: string }, attempt: number): string {
    const localPart = defaultVevenMailAddressLocalPart(user)
    return attempt === 0 ? localPart : `${localPart}${attempt + 1}`
}

const ownUser = ({ implementationParams }: { implementationParams: { userId: number } }) => ({
    userId: implementationParams.userId,
})

const implemented = implementMailAddressOperations(userContract.vevenMailAddress, {
    readMailAddress: async ({ prisma, implementationParams }) => (await prisma8Of(prisma).orm.public.User
        .whereUnique({ id: implementationParams.userId })
        .where(userPartitions.unarchived)
        .select('id')
        .include('mailAddress')
        .firstOrThrow()
    ).mailAddress,
    read: { authorizerData: ownUser },
    update: {},
    updateForwarding: { authorizerData: ownUser },
})

/**
 * Gives a user the address they have by default: their username on the main domain of Omega's
 * site, with a number after it when that is another user's or an alias's. A user who has an
 * address keeps it. Nobody asks for it: a user is given theirs when they are created, and the
 * mail worker gives it to those without one.
 *
 * @returns the user's address.
 */
const createDefault = defineSubOperation(userInternalContract.createDefault, {
    read: false,
    transaction: 'RUNS_IN',
    operation: async ({ prisma, params }): Promise<string> => {
        const { User, MailAddress } = prisma8Of(prisma).orm.public
        const user = await User
            .whereUnique({ id: params.id })
            .select('id', 'username', 'vevenMailAddress')
            .firstOrThrow()
        if (user.vevenMailAddress !== null) return user.vevenMailAddress

        loadDomainConfig()
        const domain = DomainContext.mailDomainOf(Site.root)
        for (let attempt = 0; attempt < DEFAULT_VEVEN_MAIL_ADDRESS_ATTEMPTS; attempt++) {
            const localPart = defaultVevenMailAddressLocalPartAt(user, attempt)
            const taken = await MailAddress.where({ address: `${localPart}@${domain}` }).select('id').first()
            if (taken) continue
            const { address } = await implemented.internal.create.internalCall({ prisma, data: { localPart, domain } })
            await orNotFound(User.whereUnique({ id: user.id }).select('id').updateFirst({ vevenMailAddress: address }))
            return address
        }
        throw new ServiceError('SERVER ERROR', `Fant ingen ledig e-postadresse til ${user.username}`)
    },
})

export const vevenMailAddressOperations = {
    ...implemented,
    internal: {
        ...implemented.internal,
        createDefault,
    },
} as const
