import { eventLinks } from '@/pageKits/events/links'
import { eventListFilterOf, eventListParams } from '@/pageKits/events/filter'
import EventListHeader from '@/pageKits/events/components/EventListHeader'
import EventArchiveList from '@/components/Event/EventArchiveList'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { eventTagServerCapabilities } from '@/capabilities/events/tags/serverCapabilities'
import { EventArchivePaging } from '@/contexts/paging/EventArchivePaging'
import { Paging } from '@/components/Paging/Paging'
import { serverPage } from '@/app/ServerPage'
import SiteLink from '@/components/SiteLink/SiteLink'
import { faArrowLeft } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { EventPagesConfig } from '@/pageKits/events/config'
import type { PageOperationArgs } from '@/app/ServerPage'

/** The archive of past events, rendered under `${path}/archive` on Omega's site and on the career site. */
export function eventsArchivePage(config: EventPagesConfig) {
    const links = eventLinks(config)
    return serverPage({
        operation: async ({ searchParams }: PageOperationArgs) => {
            const eventTags = await eventTagServerCapabilities.readAll({})

            return { filter: eventListFilterOf(config, searchParams), eventTags }
        },
        metadata: () => ({ title: config.titles.archive }),
        render: ({ data }) => {
            const { filter, eventTags } = data

            return (
                <PageWrapper search={{ value: filter.search, label: 'Søk i arkivet' }} headerItem={
                    <EventListHeader config={config} filter={filter} eventTags={eventTags} archive>
                        <SiteLink
                            href={links.list(filter)}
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
                        <EventArchiveList config={config} />
                    </Paging.Provider>
                </PageWrapper>
            )
        },
    })
}
