'use client'
import { articleNameClassName, UpdateArticleSubmitter } from './ArticleSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { usePathname } from 'next/navigation'
import type { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { articleContract } from '@/cms/articles/contract'
import type { ExpandedArticle } from '@/cms/articles/types'

/** The article's name, which in edit mode is edited in place and saved with its button or Enter. */
export default function ArticleName({ article, capability }: {
    article: ExpandedArticle,
    capability: ClientCapabilities.Of<typeof articleContract.update>,
}) {
    const path = usePathname()
    const submitter = Submitter.setCapability(UpdateArticleSubmitter, capability)

    return (
        <Form.Form
            submitter={Submitter.bind(submitter, { params: { articleId: article.id } })}
            editMode
            fallback={<h1 className={articleNameClassName}>{article.name}</h1>}
            defaultValues={{ name: article.name }}
            navigateWith={path}
            refreshOnSuccess
            submitButton={false}
            className="w-auto!"
        />
    )
}
