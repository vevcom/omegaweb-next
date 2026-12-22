'use client'
import { newsVisibility } from '@/app/(omegaweb)/news/newsVisibility'
import {
    DestroyNewsSubmitter,
    SetNewsPublishedSubmitter,
    UpdateNewsSubmitter,
} from '@/app/(omegaweb)/news/NewsSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { newsClientCapabilities } from '@/capabilities/news/clientCapabilities'
import { Submitter } from '@/components/Submitter/Submitter'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'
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

    return <Form.Editable submitter={Submitter.bind(UpdateNewsSubmitter, { authorizerData })} fallback={children}>
        <div className="p-4 rounded-round bg-base-100 text-base-content flex flex-wrap gap-[1em]">
            <div className="max-w-[200px]">
                <Form.Form
                    submitter={Submitter.bind(UpdateNewsSubmitter, { params: { id: news.id }, authorizerData })}
                    defaultValues={{
                        name: news.articleName,
                        endDateTime: news.endDateTime,
                        description: news.description || '',
                    }}
                    navigateWith={appHref('/news')}
                    submitText="Oppdater"
                />
                <Form.Form
                    submitter={Submitter.bind(DestroyNewsSubmitter, { params: { id: news.id }, authorizerData })}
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
                            capabilities={ClientCapabilities.bind(
                                ClientCapabilities.under(newsClientCapabilities, 'visibility'),
                                {
                                    implementationParams: { id: news.id },
                                    authorizerData: {
                                        readDoubleLevelMatrix: { visibility: doubleLevelVisibility },
                                        updateRegularLevel: { visibility: doubleLevelVisibility },
                                        updateAdminLevel: { visibility: doubleLevelVisibility },
                                    },
                                },
                            )}
                            doubleLevelVisibility={doubleLevelVisibility}
                            visibilityIds={{ regular: news.visibilityRegularId, admin: news.visibilityAdminId }}
                        />
                    </div>
                )
            }

            <div className="
                max-w-[200px]
                [&_p]:mb-[.5em] [&_p]:italic
            ">
                <p>{news.published ? 'Publisert' : 'Ikke publisert'}</p>
                <Form.Form
                    submitter={Submitter.bind(SetNewsPublishedSubmitter, { params: { id: news.id }, authorizerData })}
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
                />
            </div>
        </div>
    </Form.Editable>
}
