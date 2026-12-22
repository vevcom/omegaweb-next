'use client'
import { productCapabilities } from '@/capabilities/shop/product/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const productClientCapabilities = ClientCapabilities.from(productCapabilities)
