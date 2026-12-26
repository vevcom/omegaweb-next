'use client'
import { shopCapabilities } from '@/capabilities/shop/shop/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const shopClientCapabilities = ClientCapabilities.from(shopCapabilities)
