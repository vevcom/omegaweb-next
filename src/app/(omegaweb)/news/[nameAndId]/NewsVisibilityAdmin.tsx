'use client'
import { newsVisibility } from '@/app/(omegaweb)/news/newsVisibility'
import type { DoubleLevelVisibilityMatrix } from '@/services/visibility/types'
import type { ExpandedNewsArticle } from '@/services/news/types'

type PropTypes = {
    news: ExpandedNewsArticle
    doubleLevelVisibility: DoubleLevelVisibilityMatrix
}

/** The two visibility levels of a news article: who may read it, and who may administer it. */
export default function NewsVisibilityAdmin({ news, doubleLevelVisibility }: PropTypes) {
    return (
        <newsVisibility.Forms
            implementationParams={{ id: news.id }}
            doubleLevelVisibility={doubleLevelVisibility}
            visibilityIds={{ regular: news.visibilityRegularId, admin: news.visibilityAdminId }}
        />
    )
}
