'use client'
import { admissionCapabilities } from '@/capabilities/admission/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const admissionClientCapabilities = ClientCapabilities.from(admissionCapabilities)
