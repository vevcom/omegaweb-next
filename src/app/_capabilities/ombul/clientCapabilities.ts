'use client'
import { ombulCapabilities } from '@/capabilities/ombul/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const ombulClientCapabilities = ClientCapabilities.from(ombulCapabilities)
