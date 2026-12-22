import { cmsImageAuth } from '@/services/cms/images/auth'
import type { OwnerAuthorizer } from '@/services/cms/images/auth'

/**
 * The authorizers an owner implements `articleSectionContract` with, when one authorizer of its own
 * decides all of a section. The image's also asks for the collection of the image linked in.
 */
export function articleSectionAuthorizers<OwnerData extends object, OwnAuthorizer extends OwnerAuthorizer<OwnerData>>(
    updateSection: OwnAuthorizer & OwnerAuthorizer<OwnerData>,
) {
    const update: OwnAuthorizer = updateSection
    return {
        update,
        addPart: update,
        removePart: update,
        cmsParagraph: update,
        cmsImage: cmsImageAuth.updateAuthorizer(updateSection),
        cmsLink: update,
    }
}
