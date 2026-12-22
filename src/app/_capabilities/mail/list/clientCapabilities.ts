'use client'
import { mailingListCapabilities } from '@/capabilities/mail/list/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const mailingListClientCapabilities = ClientCapabilities.from(mailingListCapabilities)
