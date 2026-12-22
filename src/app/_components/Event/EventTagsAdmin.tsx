import EventTag from './EventTag'
import { CreateEventTagSubmitter, DestroyEventTagSubmitter, UpdateEventTagSubmitter } from './EventTagSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { eventLinks } from '@/pageKits/events/links'
import { SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { EventTag as EventTagT } from '@/prisma-generated-pn-types'
import type { EventPagesConfig } from '@/pageKits/events/config'

type PropTypes = {
    eventTags: EventTagT[]
    selectedTags: EventTagT[]
    config: EventPagesConfig
    /** Whether the tags filter the archive rather than the coming events. */
    archive: boolean
    search?: string
}

/**
 * Component that displays tags and admin for admins.
 * @param eventTags - the tags to display
 * @returns
 */
export default function EventTagsAdmin({
    eventTags,
    selectedTags,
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
                            {/* Whoever may delete a tag may change it, so the update's rule gates the pop-up. */}
                            <Form.Allowed submitter={UpdateEventTagSubmitter}>
                                <SettingsHeaderItemPopUp scale={25} popUpKey={`EventTagPopUp${tag.id}`}>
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
