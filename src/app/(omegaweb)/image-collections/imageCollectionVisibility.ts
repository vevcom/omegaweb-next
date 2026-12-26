'use client'
import { implementDoubleLevelVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'
import { dynamicImageClientCapabilities } from '@/capabilities/images/dynamic/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const imageCollectionVisibility = implementDoubleLevelVisibilityUI({
    capabilities: (implementationParams: { collectionId: number }, visibility) => (
        ClientCapabilities.bind(ClientCapabilities.under(dynamicImageClientCapabilities, 'visibility'), {
            implementationParams,
            authorizerData: {
                readDoubleLevelMatrix: { visibility },
                updateRegularLevel: { visibility },
                updateAdminLevel: { visibility },
            },
        })
    ),
    regular: {
        verb: 'kan se albumet',
        everyone: 'Alle',
        defaultMembershipRequirements: regularDefaultMembershipRequirements,
    },
    admin: {
        verb: 'kan administrere albumet',
        defaultMembershipRequirements: adminDefaultMembershipRequirements,
    },
})
