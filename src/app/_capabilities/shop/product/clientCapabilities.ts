'use client'
import { productCapabilities } from '@/capabilities/shop/product/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const productClientCapabilities = ClientCapabilities.from(productCapabilities)
