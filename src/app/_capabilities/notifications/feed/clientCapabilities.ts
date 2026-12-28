'use client'
import { feedCapabilities } from './capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const feedClientCapabilities = ClientCapabilities.from(feedCapabilities)
