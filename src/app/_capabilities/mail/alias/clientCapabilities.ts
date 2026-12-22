'use client'
import { mailAliasCapabilities } from '@/capabilities/mail/alias/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const mailAliasClientCapabilities = ClientCapabilities.from(mailAliasCapabilities)
