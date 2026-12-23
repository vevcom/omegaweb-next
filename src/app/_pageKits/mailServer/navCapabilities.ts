import { mailServerCapabilities } from '@/capabilities/mail/serverCapabilities'
import { mailAliasCapabilities } from '@/capabilities/mail/alias/capabilities'
import { mailingListCapabilities } from '@/capabilities/mail/list/capabilities'
import { mailAddressExternalCapabilities } from '@/capabilities/mail/mailAddressExternal/capabilities'

/**
 * What an admin nav offers the mail server pages on: the capabilities of listing the parts, so whoever
 * may list anything in the mail server, by permission or by owning an alias or a list, finds it.
 */
export async function mailServerNavCapabilities() {
    const { aliasOwnerVisibilities, mailingListOwnerVisibilities } = await mailServerCapabilities.readOwnerVisibilities({})
    return [
        { capability: mailAliasCapabilities.readMany, authorizerData: { aliasOwnerVisibilities } },
        { capability: mailingListCapabilities.readMany, authorizerData: { mailingListOwnerVisibilities } },
        { capability: mailAddressExternalCapabilities.readMany, authorizerData: { mailingListOwnerVisibilities } },
    ]
}
