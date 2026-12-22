'use client'
import { mailAliasCapabilities } from '@/capabilities/mail/alias/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const mailAliasClientCapabilities = ClientCapabilities.from(mailAliasCapabilities)
