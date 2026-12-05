'use client'
import { articleNameClassName } from './ArticleSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { usePathname } from 'next/navigation'
import type { ArticleSubmitters } from './ArticleSubmitters'
import type { ExpandedArticle } from '@/cms/articles/types'
import type { Rule } from '@/services/serviceContract'

/** The article's name, which in edit mode is edited in place and saved with its button or Enter. */
export default function ArticleName<EntryRule extends Rule, ImplementationParams>({ article, submitter }: {
    article: ExpandedArticle,
    submitter: Form.BoundSubmitters<ArticleSubmitters<EntryRule, Rule, ImplementationParams>['update']>,
}) {
    const path = usePathname()

    return (
        <Form.Form
            submitter={submitter}
            editMode
            fallback={<h1 className={articleNameClassName}>{article.name}</h1>}
            params={{ articleId: article.id }}
            defaultValues={{ name: article.name }}
            navigateWith={path}
            submitButton={false}
            className="w-auto!"
        />
    )
}
