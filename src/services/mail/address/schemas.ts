import { texts } from './texts'
import { issueMessage } from '@/lib/fields/issueMessage'
import { validMailAddressDomains } from '@/services/mail/domains'
import { z } from 'zod'

/** What stands before the @ of an address of ours: letters and digits, with single . _ + - between them. */
export const MAIL_ADDRESS_LOCAL_PART = /^[a-z0-9]+([._+-][a-z0-9]+)*$/
export const MAIL_ADDRESS_LOCAL_PART_MAX_LENGTH = 64

/**
 * An address of ours as it is written: what stands before the @, and the domain picked from ours.
 * A service whose rows have an address picks these for its own forms, as the alias service does.
 */
export const mailAddressDataFieldSchemas = z.object({
    localPart: z.string().trim().toLowerCase()
        .min(1, issueMessage(texts.localPartRequired))
        .max(MAIL_ADDRESS_LOCAL_PART_MAX_LENGTH, issueMessage(texts.localPartTooLong(MAIL_ADDRESS_LOCAL_PART_MAX_LENGTH)))
        .regex(MAIL_ADDRESS_LOCAL_PART, issueMessage(texts.localPartCharacters)),
    domain: z.string().trim().toLowerCase().refine(
        domain => validMailAddressDomains().includes(domain),
        () => ({ message: issueMessage(texts.invalidDomain(validMailAddressDomains())) }),
    ),
    forwardsToPrivateEmail: z.boolean(),
})

export const mailAddressParamsFieldSchemas = z.object({
    mailAddressId: z.number().min(1),
})
