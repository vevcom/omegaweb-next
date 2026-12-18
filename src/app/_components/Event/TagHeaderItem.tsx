import { TagHeasderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import PopUpProvider from '@/contexts/PopUp'
import EventTagsAdmin from '@/components/Event/EventTagsAdmin'
import React from 'react'
import type { EventTag } from '@/prisma-generated-pn-types'
import type { AllowedCapabilities } from '@/auth/authorizer/capabilities'
import type { EventPagesConfig } from '@/pageKits/events/config'

type PropTypes = {
    eventTags: EventTag[],
    currentTags: EventTag[]
    allowed: AllowedCapabilities<'createTags' | 'updateTags' | 'destroyTags'>
    config: EventPagesConfig
    /** Whether the tags filter the archive rather than the coming events. */
    archive?: boolean
    search?: string
}

export default function TagHeaderItem({
    eventTags,
    currentTags,
    allowed,
    config,
    archive = false,
    search,
}: PropTypes) {
    return (
        <TagHeasderItemPopUp popUpKey="TagEventPopUp">
            <PopUpProvider>
                <EventTagsAdmin
                    allowed={allowed}
                    eventTags={eventTags}
                    selectedTags={currentTags}
                    config={config}
                    archive={archive}
                    search={search}
                />
            </PopUpProvider>
        </TagHeasderItemPopUp>
    )
}
