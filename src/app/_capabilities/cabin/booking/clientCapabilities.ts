'use client'
import { cabinBookingCapabilities } from '@/capabilities/cabin/booking/capabilities'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'

export const cabinBookingClientCapabilities = ClientCapabilities.from(cabinBookingCapabilities)
