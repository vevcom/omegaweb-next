import { noImagePicked } from '@/components/Cms/CmsImage/noImagePicked'

/** The authorizer data of an owner's article section, whose authorizers all take the same data, the image's one more. */
export function articleSectionAuthorizerData<Data extends object>(owner: Data) {
    return {
        update: owner,
        addPart: owner,
        removePart: owner,
        cmsParagraph: owner,
        cmsImage: { ...owner, ...noImagePicked },
        cmsLink: owner,
    }
}
