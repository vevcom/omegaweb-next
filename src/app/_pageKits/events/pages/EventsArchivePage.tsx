import { eventPageKit } from '@/pageKits/events/kit'
import { eventListFilterOf, eventListParams, narrowedListOf } from '@/pageKits/events/filter'
import EventListHeader from '@/pageKits/events/components/EventListHeader'
import EventArchiveList from '@/components/Event/EventArchiveList'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { eventTagServerCapabilities } from '@/capabilities/events/tags/serverCapabilities'
import { EventArchivePaging } from '@/contexts/paging/EventArchivePaging'
import { Paging } from '@/components/Paging/Paging'
import SiteLink from '@/components/SiteLink/SiteLink'
import { faArrowLeft } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'

/** The archive of past events, on Omega's site and on the career site. */
export const eventsArchivePage = eventPageKit.page({
    route: 'archive',
    operation: async ({ searchParams, config }) => {
        const eventTags = await eventTagServerCapabilities.readAll({})

        return { filter: eventListFilterOf(config, searchParams), eventTags }
    },
    metadata: (_, { config }) => ({ title: config.titles.archive }),
    render: ({ data, mount, config }) => {
        const pages = { mount, config }
        const { filter, eventTags } = data

        return (
            <PageWrapper search={{ value: filter.search, label: 'Søk i arkivet' }} headerItem={
                <EventListHeader pages={pages} filter={filter} eventTags={eventTags} archive>
                    <SiteLink
                        to={narrowedListOf(pages, false)(filter)}
                        aria-label={`Til ${config.titles.current}`}
                        className="
                            text-base-content
                            [&_svg]:size-[30px]!
                        "
                    >
                        <FontAwesomeIcon icon={faArrowLeft} />
                    </SiteLink>
                </EventListHeader>
            }>
                <Paging.Provider paging={EventArchivePaging} serverRenderedData={[]} startPage={{
                    page: 0,
                    pageSize: 12
                }} details={eventListParams(config, filter)} key={JSON.stringify(filter)}>
                    <EventArchiveList pages={pages} />
                </Paging.Provider>
            </PageWrapper>
        )
    },
})
