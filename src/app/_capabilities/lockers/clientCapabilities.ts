'use client'
import { lockerCapabilities } from '@/capabilities/lockers/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const lockerClientCapabilities = ClientCapabilities.from(lockerCapabilities)
