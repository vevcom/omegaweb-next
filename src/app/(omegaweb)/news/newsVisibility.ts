'use client'
import { implementDoubleLevelVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'
import { newsClientCapabilities } from '@/capabilities/news/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const newsVisibility = implementDoubleLevelVisibilityUI({
    capabilities: (implementationParams: { id: number }, visibility) => (
        ClientCapabilities.bind(ClientCapabilities.under(newsClientCapabilities, 'visibility'), {
            implementationParams,
            authorizerData: {
                readDoubleLevelMatrix: { visibility },
                updateRegularLevel: { visibility },
                updateAdminLevel: { visibility },
            },
        })
    ),
    regular: {
        verb: 'kan lese nyheten',
        everyone: 'Alle',
        defaultMembershipRequirements: regularDefaultMembershipRequirements,
    },
    admin: {
        verb: 'kan administrere nyheten',
        defaultMembershipRequirements: adminDefaultMembershipRequirements,
    },
})
