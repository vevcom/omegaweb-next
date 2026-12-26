'use client'
import { articleCategoryCapabilities } from '@/capabilities/articleCategories/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const articleCategoryClientCapabilities = ClientCapabilities.from(articleCategoryCapabilities)
