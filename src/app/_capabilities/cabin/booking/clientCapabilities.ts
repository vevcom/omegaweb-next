'use client'
import { cabinBookingCapabilities } from '@/capabilities/cabin/booking/capabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const cabinBookingClientCapabilities = ClientCapabilities.from(cabinBookingCapabilities)
