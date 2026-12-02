import styles from './Article.module.scss'
import ReorderableSections from './ReorderableSections'
import ArticleName from './ArticleName'
import CoverImageEditor from './CoverImageEditor'
import EmptyArticle from './EmptyArticle'
import CmsImage from '@/cms/CmsImage/CmsImage'
import { allowedToJsObject } from '@/auth/authorizer/capabilities'
import ArticleSection from '@/cms/ArticleSection/ArticleSection'
import type { ReactNode } from 'react'
import type { ExpandedArticle } from '@/cms/articles/types'
import type { AllowedCapabilities } from '@/auth/authorizer/capabilities'

export type PropTypes = {
    article: ExpandedArticle,
    coverImageClass?: string,
    hideCoverImage?: boolean
    noMargin?: boolean
    /** For a page without a panel behind it: the sections reach its edges as the cover image does, which is rounded. */
    islands?: boolean
    sideBarContent?: ReactNode
    sideBarClassName?: string
    articleClassName?: string
    /** Shows "Denne artikkelen er tom" in edit mode only, to the one who may fill the article. */
    emptyTextOnlyInEditMode?: boolean
    allowed: AllowedCapabilities<'edit'>
}

export default function Article({
    article,
    coverImageClass,
    hideCoverImage = false,
    noMargin = false,
    islands = false,
    sideBarContent,
    sideBarClassName,
    articleClassName,
    emptyTextOnlyInEditMode = false,
    allowed,
}: PropTypes) {
    const clientAllowed = allowedToJsObject(allowed)

    return (
        <span className="
            h-full grid grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_1fr]
            [grid-template-areas:'coverImage_coverImage'_'article_sideBar']
            max-mobile:grid-cols-[minmax(0,1fr)] max-mobile:grid-rows-[auto_1fr_auto]
            max-mobile:[grid-template-areas:'coverImage'_'article'_'sideBar']
        ">
            {hideCoverImage ? <></> : (
                <span className={`
                    ${coverImageClass}
                    ${islands ? 'rounded-round' : 'rounded-t-round'}
                    [grid-area:coverImage] overflow-hidden isolate block w-full h-[min(300px,40vh)] relative
                    [&>*:nth-child(3)]:absolute [&>*:nth-child(3)]:left-4 [&>*:nth-child(3)]:bottom-4
                    [&>*:nth-child(3)]:right-4 [&>*:nth-child(3)]:wrap-anywhere
                `}>
                    <CoverImageEditor>
                        <CmsImage
                            className="
                                relative w-full h-full
                                after:absolute after:top-0 after:left-0 after:w-full after:h-full after:z-1
                                [&_div]:w-full [&_div]:h-full
                                [&_img]:absolute [&_img]:top-0 [&_img]:left-0 [&_img]:w-full [&_img]:h-[min(300px,40vh)]!
                                [&_img]:object-cover
                            "
                            width={500}
                            sizes="100vw"
                            cmsImage={article.coverImage}
                            allowed={allowed}
                        />
                    </CoverImageEditor>
                    <div className="absolute top-0 left-0 w-full h-full bg-black/30 object-cover pointer-events-none" ></div>
                    <ArticleName article={article} allowed={clientAllowed} />
                </span>
            )}
            <article
                className={`
                    [grid-area:article] isolate
                    ${islands ? '[&>*]:my-2' : 'p-4'}
                    [&>*]:isolate [&>*]:relative
                    ${styles.article}
                    ${noMargin || islands ? '' : `
                        [&>*]:my-4
                        [&>*:last-child]:mb-0
                    `}
                    ${noMargin ? '[&>*]:m-0' : ''}
                    ${hideCoverImage && 'rounded-t-round'}
                    ${articleClassName ?? ''}
                `}
            >
                {
                    article.articleSections.length === 0 &&
                        <EmptyArticle onlyInEditMode={emptyTextOnlyInEditMode} allowed={clientAllowed} />
                }
                <ReorderableSections
                    articleId={article.id}
                    allowed={clientAllowed}
                    sections={article.articleSections.toSorted((a, b) => a.order - b.order).map(section => ({
                        id: section.id,
                        node: <ArticleSection
                            articleSection={section}
                            allowed={allowed}
                        />,
                    }))}
                />

            </article>
            {sideBarContent && (
                <aside className={`
                    [grid-area:sideBar]
                    ${sideBarClassName}
                `}>
                    {sideBarContent}
                </aside>
            )}
        </span>
    )
}
