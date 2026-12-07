'use client'
import { articleNameClassName, UpdateArticleSubSubmitter } from './ArticleSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import { usePathname } from 'next/navigation'
import type { articleContract } from '@/cms/articles/contract'
import type { ExpandedArticle } from '@/cms/articles/types'

/** The article's name, which in edit mode is edited in place and saved with its button or Enter. */
export default function ArticleName({ article, capability }: {
    article: ExpandedArticle,
    capability: Form.BoundCapability<typeof articleContract.update>,
}) {
    const path = usePathname()
    const submitter = Form.implement(UpdateArticleSubSubmitter, capability)

    return (
        <Form.Form
            submitter={Form.bind(submitter, { params: { articleId: article.id } })}
            editMode
            fallback={<h1 className={articleNameClassName}>{article.name}</h1>}
            defaultValues={{ name: article.name }}
            navigateWith={path}
            submitButton={false}
            className="w-auto!"
        />
    )
}
