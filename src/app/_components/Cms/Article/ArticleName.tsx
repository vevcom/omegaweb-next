'use client'
import { ArticleNameField, ArticleNameSubSubmitter, ArticleNameValues } from './articleSubSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import useEditMode from '@/hooks/useEditMode'
import { usePathname } from 'next/navigation'
import type { ExpandedArticle } from '@/cms/articles/types'
import type { CapabilitiesJsObject } from '@/auth/authorizer/capabilities'

const nameClassName = 'text-xxl font-secondary uppercase text-white z-2 relative'

/** The article's name, which in edit mode is edited in place and saved with its button or Enter. */
export default function ArticleName({ article, capabilities }: {
    article: ExpandedArticle,
    capabilities: CapabilitiesJsObject<'canEdit'>,
}) {
    const path = usePathname()
    const editable = useEditMode({ authResult: capabilities.canEdit })

    if (!editable) return <h1 className={nameClassName}>{article.name}</h1>
    return (
        <ArticleNameSubSubmitter
            params={{ articleId: article.id }}
            defaultValues={{ name: article.name }}
            navigateWith={{ path, name: article.name }}
            submitButton={false}
            className="w-auto!"
        >
            <ArticleNameField
                kind="inPlaceText"
                name="name"
                label="Navn"
                as="h1"
                className={nameClassName}
                errorRoom={false}
            />
            <ArticleNameValues of={['name']}>{([name]) => (
                <ArticleNameValues of={['name']} saved>{([saved]) => name !== saved && (
                    <div className="
                        absolute bottom-full left-0 w-[200px]
                        [&_button]:my-2 [&_button]:mx-0
                    ">
                        <Form.SubmitButton>Lagre</Form.SubmitButton>
                    </div>
                )}</ArticleNameValues>
            )}</ArticleNameValues>
        </ArticleNameSubSubmitter>
    )
}
