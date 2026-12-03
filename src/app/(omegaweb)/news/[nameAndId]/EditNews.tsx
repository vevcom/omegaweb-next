'use client'
import { newsVisibility } from '@/app/(omegaweb)/news/newsVisibility'
import {
    DestroyNewsSubmitter,
    SetNewsPublishedField,
    SetNewsPublishedSubmitter,
    UpdateNewsEditable,
    UpdateNewsField,
    UpdateNewsSubmitter,
} from '@/app/(omegaweb)/news/newsSubmitters'
import { EMPTY_VISIBILITY } from '@/auth/visibility/emptyVisibility'
import { appHref } from '@/lib/sites/href'
import type { DoubleLevelVisibilityMatrix } from '@/services/visibility/types'
import type { ExpandedNewsArticle } from '@/services/news/types'
import type { ReactNode } from 'react'

type PropTypes = {
    news: ExpandedNewsArticle
    doubleLevelVisibility: DoubleLevelVisibilityMatrix | null
    children?: ReactNode
}

/**
 * The news admin tools in edit mode, to those who administrate the news, and the children otherwise.
 * Every tool has the rule of the news' admin level.
 */
export default function EditNews({ news, doubleLevelVisibility, children }: PropTypes) {
    const authorizerData = { visibility: doubleLevelVisibility ?? EMPTY_VISIBILITY }

    return <UpdateNewsEditable authorizerData={authorizerData} fallback={children}>
        <div className="p-4 rounded-round bg-base-100 text-base-content flex flex-wrap gap-[1em]">
            <div className="max-w-[200px]">
                <UpdateNewsSubmitter
                    params={{ id: news.id }}
                    authorizerData={authorizerData}
                    defaultValues={{
                        name: news.articleName,
                        endDateTime: news.endDateTime,
                        description: news.description || '',
                    }}
                    navigateWith={appHref('/news')}
                    submitText="Oppdater"
                >
                    <UpdateNewsField kind="string" name="name" label="Navn" />
                    <UpdateNewsField kind="date" name="endDateTime" label="Sluttdato" required />
                    <UpdateNewsField kind="text" name="description" label="Beskrivelse" />
                </UpdateNewsSubmitter>
                <DestroyNewsSubmitter
                    params={{ id: news.id }}
                    authorizerData={authorizerData}
                    navigateWith={appHref('/news')}
                    submitText="Slett nyhet"
                    confirmation={{
                        confirm: true,
                        text: 'Er du sikker på at du vil slette denne nyheten? Dette kan ikke angres.'
                    }}
                    submitColor="error"
                />
            </div>
            {
                // The editors are bound to doubleLevelVisibility rather than its fallback on purpose:
                // saving the fallback would overwrite the real requirements with fabricated ones.
                doubleLevelVisibility && (
                    <div className="
                        flex-1 flex flex-wrap gap-[1em]
                        [&_h3]:mb-[.5em]
                        [&_button[type=submit]]:w-[200px]
                    ">
                        <newsVisibility.Forms
                            doubleLevelVisibility={doubleLevelVisibility}
                            visibilityIds={{ regular: news.visibilityRegularId, admin: news.visibilityAdminId }}
                            implementationParams={{ id: news.id }}
                        />
                    </div>
                )
            }

            <div className="
                max-w-[200px]
                [&_p]:mb-[.5em] [&_p]:italic
            ">
                <p>{news.published ? 'Publisert' : 'Ikke publisert'}</p>
                <SetNewsPublishedSubmitter
                    params={{ id: news.id }}
                    authorizerData={authorizerData}
                    defaultValues={{ published: !news.published }}
                    refreshOnSuccess
                    submitText={news.published ? 'Avpubliser' : 'Publiser'}
                    submitColor={news.published ? 'error' : 'success'}
                    confirmation={{
                        confirm: true,
                        text: news.published
                            ? 'Er du sikker på at du vil avpublisere denne nyheten? ' +
                                'Den vil da bare være synlig for de som kan administrere den.'
                            : 'Er du sikker på at du vil publisere denne nyheten? ' +
                                'Det sender ut et varsel til alle som kan se den.'
                    }}
                >
                    <SetNewsPublishedField kind="hidden" name="published" label="Publisert" />
                </SetNewsPublishedSubmitter>
            </div>
        </div>
    </UpdateNewsEditable>
}
