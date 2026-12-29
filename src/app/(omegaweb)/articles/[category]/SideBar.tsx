'use client'
import EditCategory from './EditCategory'
import useScroll from '@/hooks/useScroll'
import useOnNavigation from '@/hooks/useOnNavigation'
import useViewPort from '@/hooks/useViewPort'
import ScrollArea from '@/components/ScrollIndicator/ScrollArea'
import {
    AddArticleToCategorySubmitter,
    RemoveArticleFromCategorySubmitter,
} from '@/app/(omegaweb)/articles/ArticleCategorySubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { articleCategoryHref, articleInCategoryHref } from '@/app/(omegaweb)/articles/articleCategoryHref'
import SiteLink from '@/components/SiteLink/SiteLink'
import useSiteRouter from '@/hooks/useSiteRouter'
import React, { useRef, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChevronUp } from '@fortawesome/free-solid-svg-icons'
import type { ExpandedArticleCategoryWithVisibility } from '@/services/articleCategories/types'

type PropTypes = {
    category: ExpandedArticleCategoryWithVisibility
    children: React.ReactNode
}

export default function SideBar({ category, children }: PropTypes) {
    const ref = useRef<HTMLDivElement>(null)
    const measure = useRef<HTMLDivElement>(null)
    const [openMobile, setOpenMobile] = useState(false)

    //Makes sure the sidebar does not go under the footer
    const handleHeight = (x: number, y: number) => {
        const mainRect = document.querySelector('main')?.getBoundingClientRect()
        const sidebarRect = measure.current?.getBoundingClientRect()
        const docHeight = document.documentElement.scrollHeight
        const overscroll = Math.max(0, window.innerHeight + y - docHeight)
        if (!mainRect || !sidebarRect || !ref.current) return
        ref.current.style.opacity = '1'
        if (mainRect.bottom < sidebarRect.bottom) {
            ref.current.style.maxHeight = `${mainRect.bottom - sidebarRect.top - 10 + overscroll}px`
        } else {
            ref.current.style.maxHeight = '100%'
        }
    }

    useScroll(handleHeight)
    useOnNavigation(() => handleHeight(window.screenX, window.scrollY))
    useOnNavigation(() => setOpenMobile(false))
    useViewPort(() => handleHeight(window.screenX, window.scrollY))

    return (
        <div className="
            flex relative h-full
            mobile:gap-2
        ">
            <aside className="mobile:bg-base-100 mobile:rounded-round mobile:w-[300px] mobile:left-0 mobile:z-2">
                <div ref={measure} className="mobile:h-[calc(100%-2em)]">
                    <div ref={ref} className="
                        max-mobile:hidden
                        opacity-0 h-full [transition:opacity_300ms,transform_0.05s_ease-out] overflow-auto
                        text-base-content m-[1em_0em_1em_1em] p-[calc(3*var(--rounding))]
                        [&_h2]:text-l
                    ">
                        <h2>{category.name.toUpperCase()}</h2>
                        <MainListContent category={category} />
                    </div>
                </div>
            </aside>

            <main className="
                mobile:bg-base-100 mobile:rounded-round mobile:z-1 mobile:overflow-hidden
                mobile:w-[calc(100%-300px-var(--gap))]
                max-mobile:w-full
            ">
                <ScrollArea className="h-full" scrollerClassName="max-mobile:pb-[110px]">
                    {children}
                </ScrollArea>
            </main>

            <span className={`
                hidden
                max-mobile:block
                fixed bottom-0 left-0 w-screen z-8 layer transition-[padding-bottom,height] duration-300
                [&_ul>li]:ml-[calc(50px+var(--gap))]
                ${openMobile ? `
                    pb-[60px]
                    [&_svg]:[transform:rotateX(180deg)]
                ` : 'h-[110px]'}
            `}>
                <button
                    className="flex items-center w-full h-[40px] bg-transparent border-none my-2 mx-0"
                    onClick={() => setOpenMobile(x => !x)}
                >
                    <FontAwesomeIcon
                        icon={faChevronUp}
                        className="size-[40px]! m-[5px] text-base-content transition-transform duration-[0.35s]"
                    />
                    <h1 className="my-0 mx-2 text-base-content">{category.name.toUpperCase()}</h1>
                </button>
                <MainListContent category={category} />
            </span>
        </div>

    )
}

function MainListContent({ category }: { category: ExpandedArticleCategoryWithVisibility }) {
    const { push, refresh } = useSiteRouter()
    const addArticle = Submitter.bind(AddArticleToCategorySubmitter, {
        authorizerData: { visibility: category.visibility },
    })

    return (
        <ul className="
            list-none p-0
            [&_li]:my-[1em] [&_li]:flex [&_li]:justify-between
            [&_li_a]:text-base-content [&_li_a]:no-underline
            [&_li_a:hover]:underline
        ">
            <Form.Allowed submitter={addArticle}>
                <li>
                    <Form.Form
                        submitter={Submitter.bind(addArticle, { params: { id: category.id } })}
                        submitText="Lag ny artikkel"
                        refreshOnSuccess
                    />
                </li>
            </Form.Allowed>
            {
                category.articles.map(article => (
                    <li key={article.id}>
                        <SiteLink href={articleInCategoryHref(category, article)}>
                            {article.name.toUpperCase()}
                        </SiteLink>
                        <Form.Form
                            submitter={Submitter.bind(RemoveArticleFromCategorySubmitter, {
                                params: { articleId: article.id },
                                implementationParams: { articleCategoryId: category.id },
                                authorizerData: { visibility: category.visibility },
                            })}
                            submitButton={false}
                            className="w-auto!"
                            props={{
                                articleName: article.name,
                                afterSave: () => {
                                    push(articleCategoryHref(category))
                                    refresh()
                                },
                            }}
                        />
                    </li>
                ))
            }
            <EditCategory category={category} />
        </ul>
    )
}
