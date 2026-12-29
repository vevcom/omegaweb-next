'use client'
import { texts } from './texts'
import { implementDoubleLevelVisibilityUI } from '@/components/Visibility/VisibilityComponents'
import {
    adminDefaultMembershipRequirements,
    regularDefaultMembershipRequirements,
} from '@/components/Visibility/defaultMembershipRequirements'
import { texts as visibilityTexts } from '@/components/Visibility/texts'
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
        verb: texts.canSee,
        everyone: visibilityTexts.everyone,
        defaultMembershipRequirements: regularDefaultMembershipRequirements,
    },
    admin: {
        verb: texts.canAdministrate,
        defaultMembershipRequirements: adminDefaultMembershipRequirements,
    },
})
