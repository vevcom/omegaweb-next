import { mailAliasCapabilities } from '@/capabilities/mail/alias/capabilities'
import { mailingListCapabilities } from '@/capabilities/mail/list/capabilities'
import { mailAddressExternalCapabilities } from '@/capabilities/mail/mailAddressExternal/capabilities'
import { readAliasOwnerMatrices, readMailingListOwnerMatrices } from '@/services/mail/owned'
import type { NavAuthorizerContext } from '@/lib/navDef/navDef'

/**
 * What an admin nav offers the mail server pages on: the capabilities of listing the parts, so whoever
 * may list anything in the mail server, by permission or by owning an alias or a list, finds it.
 */
export async function mailServerNavCapabilities({ prisma }: NavAuthorizerContext) {
    const [aliasOwnerVisibilities, mailingListOwnerVisibilities] = await Promise.all([
        readAliasOwnerMatrices({ prisma }),
        readMailingListOwnerMatrices({ prisma }),
    ])
    return [
        { capability: mailAliasCapabilities.readMany, authorizerData: { aliasOwnerVisibilities } },
        { capability: mailingListCapabilities.readMany, authorizerData: { mailingListOwnerVisibilities } },
        { capability: mailAddressExternalCapabilities.readMany, authorizerData: { mailingListOwnerVisibilities } },
    ]
}
