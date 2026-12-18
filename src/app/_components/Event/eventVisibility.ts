'use client'
import { implementVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'

/** A quota without requirements still takes a user to register. */
export const eventQuotaVisibility = implementVisibilityUI({
    verb: 'kan melde seg på',
    everyone: 'Alle som er logget inn',
    defaultMembershipRequirements: regularDefaultMembershipRequirements,
})

// Saved with the rest of the event's setup, so it has no update action of its own.
export const eventAdminVisibility = implementVisibilityUI({
    verb: 'kan administrere arrangementet',
    defaultMembershipRequirements: adminDefaultMembershipRequirements,
})
