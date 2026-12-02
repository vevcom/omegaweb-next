'use client'
import { newsVisibility } from '@/app/(omegaweb)/news/newsVisibility'
import {
    DestroyNewsSubmitter,
    SetNewsPublishedField,
    SetNewsPublishedSubmitter,
    UpdateNewsField,
    UpdateNewsSubmitter,
} from '@/app/(omegaweb)/news/newsSubmitters'
import useEditMode from '@/hooks/useEditMode'
import { newsCapabilities } from '@/capabilities/news/capabilities'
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
 * This component renders children if editmode is off and news admin tools if editmode is on
 * pass it not: id of article to make sure not to display that article
 */
export default function EditNews({ news, doubleLevelVisibility, children }: PropTypes) {
    const authorizerData = { visibility: doubleLevelVisibility ?? EMPTY_VISIBILITY }
    const canUpdate = useEditMode({ capability: newsCapabilities.update, authorizerData })
    const canDestroy = useEditMode({ capability: newsCapabilities.destroy, authorizerData })
    const canUpdateRegularVisibility = useEditMode({
        capability: newsCapabilities.visibility.updateRegularLevel,
        authorizerData,
    })
    const canUpdateAdminVisibility = useEditMode({
        capability: newsCapabilities.visibility.updateAdminLevel,
        authorizerData,
    })
    const canSetPublished = useEditMode({ capability: newsCapabilities.setPublished, authorizerData })

    // The editors are bound to doubleLevelVisibility rather than its fallback on purpose:
    // saving the fallback would overwrite the real requirements with fabricated ones.
    const canEditVisibility = doubleLevelVisibility !== null &&
        (canUpdateRegularVisibility || canUpdateAdminVisibility)
    if (!canUpdate && !canDestroy && !canEditVisibility && !canSetPublished) return children

    return (
        <div className="p-4 rounded-round bg-base-100 text-base-content flex flex-wrap gap-[1em]">
            <div className="max-w-[200px]">
                {
                    canUpdate && (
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
                    )
                }
                {
                    canDestroy && (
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
                    )
                }
            </div>
            {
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
                {
                    canSetPublished && (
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
                    )
                }
            </div>
        </div>
    )
}
