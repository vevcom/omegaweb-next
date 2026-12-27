import { TagHeasderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import PopUpProvider from '@/contexts/PopUp'
import EventTagsAdmin from '@/components/Event/EventTagsAdmin'
import React from 'react'
import type { EventTag } from '@/prisma-generated-pn-types'
import type { EventListFilter } from '@/pageKits/events/links'
import type { narrowedListOf } from '@/pageKits/events/filter'

type PropTypes = {
    eventTags: EventTag[],
    filter: EventListFilter
    linkTo: ReturnType<typeof narrowedListOf>
}

export default function TagHeaderItem({
    eventTags,
    filter,
    linkTo,
}: PropTypes) {
    return (
        <TagHeasderItemPopUp popUpKey="TagEventPopUp" ariaLabel="Filtrer på tagger">
            <PopUpProvider>
                <EventTagsAdmin eventTags={eventTags} filter={filter} linkTo={linkTo} />
            </PopUpProvider>
        </TagHeasderItemPopUp>
    )
}
