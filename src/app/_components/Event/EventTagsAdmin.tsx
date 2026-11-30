import EventTag from './EventTag'
import {
    CreateEventTagField,
    CreateEventTagSubmitter,
    DestroyEventTagSubmitter,
    UpdateEventTagField,
    UpdateEventTagSubmitter,
} from './eventTagSubmitters'
import { eventLinks } from '@/pageKits/events/links'
import { SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { EventTag as EventTagT } from '@/prisma-generated-pn-types'
import type { Capabilities } from '@/auth/authorizer/capabilities'
import type { EventPagesConfig } from '@/pageKits/events/config'

type PropTypes = {
    eventTags: EventTagT[]
    capabilities: Capabilities<'canCreateTags' | 'canUpdateTags' | 'canDestroyTags'>
    selectedTags: EventTagT[]
    config: EventPagesConfig
    /** Whether the tags filter the archive rather than the coming events. */
    archive: boolean
    search?: string
}

/**
 * Component that displays tags and admin for admins.
 * @param eventTags - the tags to display
 * @param capabilities - which of creating, updating and destroying tags to offer
 * @returns
 */
export default function EventTagsAdmin({
    eventTags,
    selectedTags,
    capabilities,
    config,
    archive,
    search,
}: PropTypes) {
    const links = eventLinks(config)
    const listHref = archive ? links.archive : links.list
    const removeFromUrl = (tag: string) => listHref(
        selectedTags.filter(tagItem => tagItem.name !== tag).map(tagItem => tagItem.name),
        search,
    )
    const addToUrl = (tag: string) => listHref([...selectedTags.map(tagItem => tagItem.name), tag], search)
    return (
        <div className="max-h-[80svh]">
            <h1>Tagger</h1>
            {
                capabilities.canCreateTags.authorized && (
                    <span className="
                        flex items-center
                        [&_form]:flex
                        max-mobile:[&_form]:flex-col
                        mobile:[&_form]:grid mobile:[&_form]:grid-cols-2 mobile:[&_form]:w-[30rem]
                        mobile:[&_form]:items-center mobile:[&_form]:gap-x-[1em]
                    ">
                        <CreateEventTagSubmitter refreshOnSuccess submitText="Lag">
                            <CreateEventTagField kind="string" name="name" label="Navn" />
                            <CreateEventTagField kind="text" name="description" label="Beskrivelse" />
                            <CreateEventTagField kind="colour" name="color" label="Farge" />
                        </CreateEventTagSubmitter>
                    </span>
                )
            }
            <ul className="
                mt-[1em] flex flex-row flex-wrap gap-[2em] overflow-y-auto overflow-x-visible list-none isolate pb-[5em]
                [&_a]:no-underline
                [&_li]:flex [&_li]:items-center [&_li]:z-1
                [&_li:hover]:z-2
            ">
                {
                    eventTags.map((tag, index) => (
                        <li key={index} >
                            <SiteLink
                                className={
                                    selectedTags.map(tagItem => tagItem.name).includes(tag.name) ? `
                                        relative
                                        hover:after:content-['✖'] hover:after:text-[length:4em]
                                        hover:after:text-base-content hover:after:absolute hover:after:left-1/2
                                        hover:after:top-1/2 hover:after:-translate-x-1/2 hover:after:-translate-y-1/2
                                    ` : ''
                                }
                                href={
                                    selectedTags.map(tagItem => tagItem.name).includes(tag.name) ?
                                        removeFromUrl(tag.name) : addToUrl(tag.name)
                                }
                            >
                                <EventTag eventTag={tag} />
                            </SiteLink>
                            {
                                capabilities.canUpdateTags.authorized || capabilities.canDestroyTags.authorized ? (
                                    <SettingsHeaderItemPopUp scale={25} popUpKey={`EventTagPopUp${tag.id}`}>
                                        {capabilities.canUpdateTags.authorized && <span
                                            className="border-b-3 border-base-300"
                                        >
                                            <UpdateEventTagSubmitter
                                                params={{ id: tag.id }}
                                                defaultValues={{
                                                    name: tag.name,
                                                    description: tag.description,
                                                    color: { red: tag.colorR, green: tag.colorG, blue: tag.colorB },
                                                }}
                                                refreshOnSuccess
                                                submitText="Oppdater"
                                            >
                                                <UpdateEventTagField kind="string" name="name" label="Navn" />
                                                <UpdateEventTagField kind="text" name="description" label="Beskrivelse" />
                                                <UpdateEventTagField kind="colour" name="color" label="Farge" />
                                            </UpdateEventTagSubmitter>
                                        </span>
                                        }
                                        {capabilities.canDestroyTags.authorized && <span>
                                            <DestroyEventTagSubmitter
                                                params={{ id: tag.id }}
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
                                        }
                                    </SettingsHeaderItemPopUp>
                                ) : <></>
                            }
                        </li>
                    ))
                }
            </ul>
        </div>
    )
}
