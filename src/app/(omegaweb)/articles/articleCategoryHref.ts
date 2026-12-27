import { appHref } from '@/lib/sites/href'
import { formatVevenUri } from '@/lib/urlEncoding'
import type { AppHref } from '@/lib/sites/href'

/** The page of a category is named by the category, which may hold any character. */
export function articleCategoryHref(category: { name: string }): AppHref {
    return appHref(`/articles/${encodeURIComponent(category.name)}`)
}

export function articleInCategoryHref(category: { name: string }, article: { name: string, id: number }): AppHref {
    return appHref(`${articleCategoryHref(category)}/${formatVevenUri(article.name, article.id)}`)
}
