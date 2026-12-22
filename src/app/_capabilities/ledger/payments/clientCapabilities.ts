'use client'
import { paymentCapabilities } from '@/capabilities/ledger/payments/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const paymentClientCapabilities = ClientCapabilities.from(paymentCapabilities)
