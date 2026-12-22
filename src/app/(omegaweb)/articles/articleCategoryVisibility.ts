'use client'
import { implementDoubleLevelVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'
import { articleCategoryClientCapabilities } from '@/capabilities/articleCategories/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'

export const articleCategoryVisibility = implementDoubleLevelVisibilityUI({
    capabilities: (implementationParams: { id: number }, visibility) => (
        ClientCapabilities.bind(ClientCapabilities.under(articleCategoryClientCapabilities, 'visibility'), {
            implementationParams,
            authorizerData: {
                readDoubleLevelMatrix: { visibility },
                updateRegularLevel: { visibility },
                updateAdminLevel: { visibility },
            },
        })
    ),
    regular: {
        verb: 'kan lese artiklene',
        everyone: 'Alle',
        defaultMembershipRequirements: regularDefaultMembershipRequirements,
    },
    admin: {
        verb: 'kan redigere artiklene',
        defaultMembershipRequirements: adminDefaultMembershipRequirements,
    },
})
