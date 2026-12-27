import { TagHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import PopUpProvider from '@/contexts/PopUp'
import EventTagsAdmin from '@/components/Event/EventTagsAdmin'
import React from 'react'
import type { EventTag } from '@/prisma-generated-pn-types'
import type { EventLinks, EventListFilter } from '@/pageKits/events/links'

type PropTypes = {
    eventTags: EventTag[],
    filter: EventListFilter
    listHref: EventLinks['list']
}

export default function TagHeaderItem({
    eventTags,
    filter,
    listHref,
}: PropTypes) {
    return (
        <TagHeaderItemPopUp popUpKey="TagEventPopUp" ariaLabel="Filtrer på tagger">
            <PopUpProvider>
                <EventTagsAdmin eventTags={eventTags} filter={filter} listHref={listHref} />
            </PopUpProvider>
        </TagHeaderItemPopUp>
    )
}
