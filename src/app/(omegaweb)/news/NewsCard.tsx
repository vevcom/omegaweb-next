import ImageCard from '@/components/ImageCard/ImageCard'
import { newsRoutes } from '@/app/(omegaweb)/news/routes'
import type { SimpleNewsArticle } from '@/services/news/types'

type PropTypes = {
    news: SimpleNewsArticle
}

export default function NewsCard({ news }: PropTypes) {
    return (
        <ImageCard
            href={newsRoutes.article(news).href}
            title={news.articleName}
            image={news.coverImage}
        >
            <p>{news.description}</p>
        </ImageCard>
    )
}
