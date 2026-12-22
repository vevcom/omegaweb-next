'use client'
import { mailingListCapabilities } from '@/capabilities/mail/list/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const mailingListClientCapabilities = ClientCapabilities.from(mailingListCapabilities)
