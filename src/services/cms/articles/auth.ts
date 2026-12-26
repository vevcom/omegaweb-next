import { articleSectionAuthorizers } from '@/services/cms/articleSections/auth'
import type { OwnerAuthorizer } from '@/services/cms/images/auth'

/**
 * The authorizers an owner implements `articleContract` with, when one authorizer of its own
 * decides all of an article and its sections. The cover image's and the sections' images' also ask
 * for the collection of the image linked in.
 */
export function articleAuthorizers<OwnerData extends object, OwnAuthorizer extends OwnerAuthorizer<OwnerData>>(
    updateArticle: OwnAuthorizer & OwnerAuthorizer<OwnerData>,
) {
    const update: OwnAuthorizer = updateArticle
    const sections = articleSectionAuthorizers<OwnerData, OwnAuthorizer>(updateArticle)
    return { update, addSection: update, reorderSections: update, coverImage: sections.cmsImage, sections }
}
