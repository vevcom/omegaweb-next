'use client'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { implementMailAddressSubmitters } from '@/components/Mail/MailAddressSubmitters'

export const vevenMailAddressSubmitters = implementMailAddressSubmitters(userCapabilities.vevenMailAddress)
