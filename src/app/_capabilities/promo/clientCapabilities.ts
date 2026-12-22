'use client'
import { promoCapabilities } from '@/capabilities/promo/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const promoClientCapabilities = ClientCapabilities.from(promoCapabilities)
