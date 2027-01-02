'use client'
import { implementVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import { adminDefaultMembershipRequirements } from '@/components/Visibility/defaultMembershipRequirements'

export const channelVisibility = implementVisibilityUI({
    verb: 'har tilgang til kanalen',
    everyone: 'Alle brukere',
    defaultMembershipRequirements: adminDefaultMembershipRequirements,
})
