'use client'
import { cabinArticleCapabilities } from '@/capabilities/cabin/article/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const cabinArticleClientCapabilities = ClientCapabilities.from(cabinArticleCapabilities)
