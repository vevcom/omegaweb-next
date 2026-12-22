'use client'
import EndlessScroll from '@/components/PagingWrappers/EndlessScroll'
import { OldNewsPaging } from '@/contexts/paging/OldNewsPaging'
import NewsCard from '@/app/(omegaweb)/news/NewsCard'
import type { ReactNode } from 'react'

type PropTypes = {
    serverRendered: ReactNode
}

export default function OldNewsList({ serverRendered }: PropTypes) {
    return (
        <div className="image-card-list">
            { serverRendered }
            <EndlessScroll
                pagingContext={OldNewsPaging.Context}
                renderer={news => (
                    <NewsCard news={news} />
                )}
            />
        </div>
    )
}
