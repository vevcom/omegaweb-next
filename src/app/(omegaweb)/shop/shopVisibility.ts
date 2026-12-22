'use client'
import { implementDoubleLevelVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'
import { shopClientCapabilities } from '@/capabilities/shop/shop/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const shopVisibility = implementDoubleLevelVisibilityUI({
    capabilities: (implementationParams: { shopId: number }, visibility) => (
        ClientCapabilities.bind(ClientCapabilities.under(shopClientCapabilities, 'visibility'), {
            implementationParams,
            authorizerData: {
                readDoubleLevelMatrix: { visibility },
                updateRegularLevel: { visibility },
                updateAdminLevel: { visibility },
            },
        })
    ),
    regular: {
        verb: 'kan handle i butikken',
        everyone: 'Alle',
        defaultMembershipRequirements: regularDefaultMembershipRequirements,
    },
    admin: {
        verb: 'kan administrere butikken',
        defaultMembershipRequirements: adminDefaultMembershipRequirements,
    },
})
