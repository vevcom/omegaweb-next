'use client'
import { ombulCapabilities } from '@/capabilities/ombul/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const ombulClientCapabilities = ClientCapabilities.from(ombulCapabilities)
