'use client'
import { articleCategoryCapabilities } from '@/capabilities/articleCategories/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const articleCategoryClientCapabilities = ClientCapabilities.from(articleCategoryCapabilities)
