import { noImagePicked } from '@/components/Cms/CmsImage/noImagePicked'
import { articleSectionAuthorizerData } from '@/components/Cms/ArticleSection/articleSectionAuthorizerData'

/** The authorizer data of an owner's article, whose authorizers all take the same data, the images' one more. */
export function articleAuthorizerData<Data extends object>(owner: Data) {
    return {
        update: owner,
        addSection: owner,
        reorderSections: owner,
        coverImage: { ...owner, ...noImagePicked },
        sections: articleSectionAuthorizerData(owner),
    }
}
