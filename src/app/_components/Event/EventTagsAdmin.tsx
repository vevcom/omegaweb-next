import EventTag from './EventTag'
import { CreateEventTagSubmitter, DestroyEventTagSubmitter, UpdateEventTagSubmitter } from './EventTagSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventListLink } from '@/pageKits/events/links'
import { toggled } from '@/pageKits/events/filter'
import { SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { EventTag as EventTagT } from '@/prisma-generated-pn-types'
import type { EventPagesConfig } from '@/pageKits/events/config'
import type { EventListFilter } from '@/pageKits/events/links'

type PropTypes = {
    eventTags: EventTagT[]
    /** What the list is narrowed to now. Picking a tag links to the list with it added or removed. */
    filter: EventListFilter
    config: EventPagesConfig
    /** Whether the tags filter the archive rather than the coming events. */
    archive: boolean
}

const pickedClassName = `
    relative
    hover:after:content-['✖'] hover:after:text-[length:4em] hover:after:text-base-content hover:after:absolute
    hover:after:left-1/2 hover:after:top-1/2 hover:after:-translate-x-1/2 hover:after:-translate-y-1/2
`

/** The tags to narrow a list of events by, and the administration of the tags for those who may. */
export default function EventTagsAdmin({
    eventTags,
    filter,
    config,
    archive,
}: PropTypes) {
    const listHref = eventListLink(config, archive)
    const pickedTagNames = filter.tagNames ?? []
    return (
        <div className="max-h-[80svh]">
            <h1>Tagger</h1>
            <Form.Allowed submitter={CreateEventTagSubmitter}>
                <span className="
                    flex items-center
                    [&_form]:flex
                    max-mobile:[&_form]:flex-col
                    mobile:[&_form]:grid mobile:[&_form]:grid-cols-2 mobile:[&_form]:w-[30rem]
                    mobile:[&_form]:items-center mobile:[&_form]:gap-x-[1em]
                ">
                    <Form.Form submitter={CreateEventTagSubmitter} refreshOnSuccess submitText="Lag" />
                </span>
            </Form.Allowed>
            <ul className="
                mt-[1em] flex flex-row flex-wrap gap-[2em] overflow-y-auto overflow-x-visible list-none isolate pb-[5em]
                [&_a]:no-underline
                [&_li]:flex [&_li]:items-center [&_li]:z-1
                [&_li:hover]:z-2
            ">
                {
                    eventTags.map(tag => (
                        <li key={tag.id} >
                            <SiteLink
                                className={pickedTagNames.includes(tag.name) ? pickedClassName : ''}
                                href={listHref({ ...filter, tagNames: toggled(pickedTagNames, tag.name) })}
                            >
                                <EventTag eventTag={tag} />
                            </SiteLink>
                            {/* Whoever may delete a tag may change it, so the update's authorizer gates the pop-up. */}
                            <Form.Allowed submitter={UpdateEventTagSubmitter}>
                                <SettingsHeaderItemPopUp
                                    scale={25}
                                    popUpKey={`EventTagPopUp${tag.id}`}
                                    ariaLabel={`Innstillinger for taggen ${tag.name}`}
                                >
                                    <span className="border-b-3 border-base-300">
                                        <Form.Form
                                            submitter={Submitter.bind(UpdateEventTagSubmitter, { params: { id: tag.id } })}
                                            defaultValues={{
                                                name: tag.name,
                                                description: tag.description,
                                                color: { red: tag.colorR, green: tag.colorG, blue: tag.colorB },
                                            }}
                                            refreshOnSuccess
                                            submitText="Oppdater"
                                            closePopUpOnSuccess={`EventTagPopUp${tag.id}`}
                                        />
                                    </span>
                                    <Form.Allowed submitter={DestroyEventTagSubmitter}>
                                        <span>
                                            <Form.Form
                                                submitter={Submitter.bind(DestroyEventTagSubmitter, {
                                                    params: { id: tag.id },
                                                })}
                                                closePopUpOnSuccess={`EventTagPopUp${tag.id}`}
                                                refreshOnSuccess
                                                submitColor="error"
                                                confirmation={{
                                                    confirm: true,
                                                    text: 'Er du sikker på at du vil slette denne taggen?'
                                                }}
                                                submitText="Slett"
                                            />
                                        </span>
                                    </Form.Allowed>
                                </SettingsHeaderItemPopUp>
                            </Form.Allowed>
                        </li>
                    ))
                }
            </ul>
        </div>
    )
}
