'use client'
import { texts } from './texts'
import { implementDoubleLevelVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'
import { texts as visibilityTexts } from '@/components/Visibility/texts'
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
        verb: texts.canRead,
        everyone: visibilityTexts.everyone,
        defaultMembershipRequirements: regularDefaultMembershipRequirements,
    },
    admin: {
        verb: texts.canEdit,
        defaultMembershipRequirements: adminDefaultMembershipRequirements,
    },
})
