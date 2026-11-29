'use client'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { MailAddressSubSubmitter } from '@/components/Mail/MailAddressForm'
import { MailForwardingSubSubmitter } from '@/components/Mail/MailForwardingForm'

export const VevenMailAddressSubmitter = MailAddressSubSubmitter.implement(userCapabilities.vevenMailAddress.update)

export const VevenMailAddressForwardingSubmitter = MailForwardingSubSubmitter.implement(
    userCapabilities.vevenMailAddress.updateForwarding,
)
