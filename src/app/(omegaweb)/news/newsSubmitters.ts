'use client'
import { newsVisibility } from './newsVisibility'
import { Form } from '@/components/Form/Declared/Form'
import { newsCapabilities } from '@/capabilities/news/capabilities'
import { formatVevenUri } from '@/lib/urlEncoding'
import { appHref } from '@/lib/sites/href'
import type { AppHref } from '@/lib/sites/href'

export const {
    Submitter: CreateNewsSubmitter,
    Field: CreateNewsField,
    Allowed: CreateNewsAllowed,
} = Form.Submitter({
    capability: newsCapabilities.create,
    kinds: newsVisibility.kinds,
    navigateOnSuccess: (saved, newsHref: AppHref, news) => newsPage(newsHref, news),
})

export const { Submitter: UpdateNewsSubmitter, Field: UpdateNewsField, Editable: UpdateNewsEditable } = Form.Submitter({
    capability: newsCapabilities.update,
    navigateOnSuccess: (saved, newsHref: AppHref, news) => newsPage(newsHref, news),
})

export const { Submitter: DestroyNewsSubmitter } = Form.Submitter({
    capability: newsCapabilities.destroy,
    navigateOnSuccess: (saved, newsHref: AppHref) => newsHref,
})

export const { Submitter: SetNewsPublishedSubmitter, Field: SetNewsPublishedField } = Form.Submitter({
    capability: newsCapabilities.setPublished,
})

function newsPage(newsHref: AppHref, news: { articleName: string, id: number }) {
    return appHref(`${newsHref}/${formatVevenUri(news.articleName, news.id)}`)
}
