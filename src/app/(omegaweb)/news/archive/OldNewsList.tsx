'use client'
import { Paging } from '@/components/Paging/Paging'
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
            <Paging.EndlessScroll
                paging={OldNewsPaging}
                emptyText="Ingen gamle nyheter å vise."
                renderer={news => (
                    <NewsCard news={news} />
                )}
            />
        </div>
    )
}
