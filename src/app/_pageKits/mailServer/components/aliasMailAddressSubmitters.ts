'use client'
import { mailAliasCapabilities } from '@/capabilities/mail/alias/capabilities'
import { implementMailAddressSubmitters } from '@/components/Mail/MailAddressSubmitters'

export const aliasMailAddressSubmitters = implementMailAddressSubmitters(mailAliasCapabilities.mailAddress)
