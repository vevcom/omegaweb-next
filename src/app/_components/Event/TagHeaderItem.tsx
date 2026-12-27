import { TagHeasderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import PopUpProvider from '@/contexts/PopUp'
import EventTagsAdmin from '@/components/Event/EventTagsAdmin'
import React from 'react'
import type { EventTag } from '@/prisma-generated-pn-types'
import type { EventPagesConfig } from '@/pageKits/events/config'
import type { EventListFilter } from '@/pageKits/events/links'

type PropTypes = {
    eventTags: EventTag[],
    filter: EventListFilter
    config: EventPagesConfig
    /** Whether the tags filter the archive rather than the coming events. */
    archive?: boolean
}

export default function TagHeaderItem({
    eventTags,
    filter,
    config,
    archive = false,
}: PropTypes) {
    return (
        <TagHeasderItemPopUp popUpKey="TagEventPopUp" ariaLabel="Filtrer på tagger">
            <PopUpProvider>
                <EventTagsAdmin
                    eventTags={eventTags}
                    filter={filter}
                    config={config}
                    archive={archive}
                />
            </PopUpProvider>
        </TagHeasderItemPopUp>
    )
}
