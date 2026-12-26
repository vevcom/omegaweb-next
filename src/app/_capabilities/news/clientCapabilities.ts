'use client'
import { newsCapabilities } from '@/capabilities/news/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const newsClientCapabilities = ClientCapabilities.from(newsCapabilities)
