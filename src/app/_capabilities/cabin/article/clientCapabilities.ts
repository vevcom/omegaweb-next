'use client'
import { cabinArticleCapabilities } from '@/capabilities/cabin/article/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const cabinArticleClientCapabilities = ClientCapabilities.from(cabinArticleCapabilities)
