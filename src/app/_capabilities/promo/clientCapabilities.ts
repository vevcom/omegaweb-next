'use client'
import { promoCapabilities } from '@/capabilities/promo/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const promoClientCapabilities = ClientCapabilities.from(promoCapabilities)
