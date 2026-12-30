import { eventPageKit } from '@/pageKits/events/kit'
import { eventListFilterOf, eventListParams, narrowedListOf } from '@/pageKits/events/filter'
import EventListHeader from '@/pageKits/events/components/EventListHeader'
import CreateEventForm from '@/components/Event/CreateEventForm'
import { CreateEventSubmitter } from '@/components/Event/EventSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import EventCard from '@/components/Event/EventCard'
import { AddHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import ArchiveLink from '@/components/HeaderItems/ArchiveLink'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { eventServerCapabilities } from '@/capabilities/events/serverCapabilities'
import { eventTagServerCapabilities } from '@/capabilities/events/tags/serverCapabilities'
import { committeeServerCapabilities } from '@/capabilities/groups/committees/serverCapabilities'
import { withFallback } from '@/app/ServerPage'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons'

/** The list of coming events, on Omega's site and on the career site. */
export const eventsPage = eventPageKit.page({
    route: 'list',
    operation: async ({ searchParams, session, config }) => {
        const filter = eventListFilterOf(config, searchParams)

        const [currentEvents, eventTags, committees] = await Promise.all([
            eventServerCapabilities.readManyCurrent({ params: eventListParams(config, filter) }),
            eventTagServerCapabilities.readAll({}),
            // Only used to populate the "hosting committee" picker of the form creating events; a
            // session without COMMITTEE_USE gets no picker rather than losing the whole page.
            withFallback(committeeServerCapabilities.readAll({}), null),
        ])

        // The creator's own committee is offered as the host of a new event.
        const defaultHostCommitteeId = committees?.find(committee => session.memberships.some(membership => (
            membership.active && membership.groupId === committee.groupId
        )))?.id ?? null

        return { filter, currentEvents, eventTags, committees, defaultHostCommitteeId }
    },
    metadata: (_, { config }) => ({ title: config.titles.current }),
    render: ({ data, session, mount, config }) => {
        const pages = { mount, config }
        const { filter, currentEvents, eventTags, committees, defaultHostCommitteeId } = data
        const noEvents = filter.search ? (
            <div className="flex flex-col items-center gap-3 mt-12 text-base-content/80">
                <FontAwesomeIcon icon={faMagnifyingGlass} className="text-4xl" />
                <i>Ingen kommende arrangementer matcher søket</i>
            </div>
        ) : (
            <i>Det er for tiden ingen kommende arrangementer</i>
        )

        return (
            <PageWrapper search={{ value: filter.search, label: 'Søk etter arrangement' }} headerItem={
                <EventListHeader pages={pages} filter={filter} eventTags={eventTags}>
                    <Form.Allowed
                        submitter={Submitter.bind(CreateEventSubmitter, {
                            authorizerData: { callerId: session.user?.id, setsCompany: false },
                        })}
                    >
                        <AddHeaderItemPopUp popUpKey="CreateEventPopUp">
                            <div className="min-w-[50vw] grid place-content-center">
                                <CreateEventForm
                                    pages={pages}
                                    creatorId={session.user?.id ?? null}
                                    committees={committees}
                                    defaultHostCommitteeId={defaultHostCommitteeId}
                                />
                            </div>
                        </AddHeaderItemPopUp>
                    </Form.Allowed>
                    <ArchiveLink href={narrowedListOf(pages, true)(filter).href} />
                </EventListHeader>
            }>
                {currentEvents.length ? (
                    <div className="row-list">
                        {currentEvents.map(event => (
                            <EventCard event={event} pages={pages} key={event.id} />
                        ))}
                    </div>
                ) : noEvents}
            </PageWrapper>
        )
    },
})
