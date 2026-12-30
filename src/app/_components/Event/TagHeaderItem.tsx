import { TagHeasderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import PopUpProvider from '@/contexts/PopUp'
import EventTagsAdmin from '@/components/Event/EventTagsAdmin'
import React from 'react'
import type { EventTag } from '@/prisma-generated-pn-types'
import type { EventPages } from '@/pageKits/events/config'
import type { EventListFilter } from '@/pageKits/events/links'

type PropTypes = {
    eventTags: EventTag[],
    filter: EventListFilter
    pages: EventPages
    /** Whether the tags filter the archive rather than the coming events. */
    archive?: boolean
}

export default function TagHeaderItem({
    eventTags,
    filter,
    pages,
    archive = false,
}: PropTypes) {
    return (
        <TagHeasderItemPopUp popUpKey="TagEventPopUp" ariaLabel="Filtrer på tagger">
            <PopUpProvider>
                <EventTagsAdmin
                    eventTags={eventTags}
                    filter={filter}
                    pages={pages}
                    archive={archive}
                />
            </PopUpProvider>
        </TagHeasderItemPopUp>
    )
}
