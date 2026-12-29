'use client'
import { texts } from './texts'
import { implementDoubleLevelVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'
import { texts as visibilityTexts } from '@/components/Visibility/texts'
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
        verb: texts.canRead,
        everyone: visibilityTexts.everyone,
        defaultMembershipRequirements: regularDefaultMembershipRequirements,
    },
    admin: {
        verb: texts.canAdministrate,
        defaultMembershipRequirements: adminDefaultMembershipRequirements,
    },
})
