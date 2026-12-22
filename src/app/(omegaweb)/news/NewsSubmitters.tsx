'use client'
import { newsVisibility } from './newsVisibility'
import { Submitter } from '@/components/Submitter/Submitter'
import { newsCapabilities } from '@/capabilities/news/capabilities'
import { formatVevenUri } from '@/lib/urlEncoding'
import { appHref } from '@/lib/sites/href'
import type { AppHref } from '@/lib/sites/href'

export const CreateNewsSubmitter = Submitter.fromCapability(
    {
        capability: newsCapabilities.create,
        kinds: newsVisibility.kinds,
        navigateOnSuccess: (saved, newsHref: AppHref, news) => newsPage(newsHref, news),
    },
    ({ Field }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="text" name="description" label="Beskrivelse" />
        {/*
          * The levels are collected here rather than after the fact: a news article created
          * with an empty admin level would be administrable by anyone until it was narrowed.
          */}
        <div className="flex flex-col gap-[0.5rem]">
            <h3>{newsVisibility.admin.heading}</h3>
            <Field kind="adminVisibility" name="visibilityAdminRequirements" />
            <h3>{newsVisibility.regular.heading}</h3>
            <Field kind="regularVisibility" name="visibilityRegularRequirements" />
        </div>
    </>,
)

export const UpdateNewsSubmitter = Submitter.fromCapability(
    {
        capability: newsCapabilities.update,
        navigateOnSuccess: (saved, newsHref: AppHref, news) => newsPage(newsHref, news),
    },
    ({ Field }) => <>
        <Field kind="string" name="name" label="Navn" />
        <Field kind="date" name="endDateTime" label="Sluttdato" required />
        <Field kind="text" name="description" label="Beskrivelse" />
    </>,
)

export const DestroyNewsSubmitter = Submitter.fromCapability({
    capability: newsCapabilities.destroy,
    navigateOnSuccess: (saved, newsHref: AppHref) => newsHref,
})

export const SetNewsPublishedSubmitter = Submitter.fromCapability(
    { capability: newsCapabilities.setPublished },
    ({ Field }) => <Field kind="hidden" name="published" label="Publisert" />,
)

function newsPage(newsHref: AppHref, news: { articleName: string, id: number }) {
    return appHref(`${newsHref}/${formatVevenUri(news.articleName, news.id)}`)
}
