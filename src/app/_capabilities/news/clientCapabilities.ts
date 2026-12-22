'use client'
import { newsCapabilities } from '@/capabilities/news/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const newsClientCapabilities = ClientCapabilities.from(newsCapabilities)
