'use client'
import { shopCapabilities } from '@/capabilities/shop/shop/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const shopClientCapabilities = ClientCapabilities.from(shopCapabilities)
