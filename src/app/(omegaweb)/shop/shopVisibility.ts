'use client'
import { texts } from './texts'
import { implementDoubleLevelVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'
import { texts as visibilityTexts } from '@/components/Visibility/texts'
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
        verb: texts.canShop,
        everyone: visibilityTexts.everyone,
        defaultMembershipRequirements: regularDefaultMembershipRequirements,
    },
    admin: {
        verb: texts.canAdministrate,
        defaultMembershipRequirements: adminDefaultMembershipRequirements,
    },
})
