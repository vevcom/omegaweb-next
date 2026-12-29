'use client'
import { treeConnectorClassName } from './constants'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import Checkbox from '@/components/UI/Checkbox'
import { buttonClassName } from '@/components/UI/buttonClassName'
import { notificationSubscriptionCapabilities } from '@/capabilities/notifications/subscription/capabilities'
import {
    allNotificationMethodsOff,
    notificationMethodsArray,
    notificationMethodsDisplayMap,
} from '@/services/notifications/constants'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChevronRight, faSitemap } from '@fortawesome/free-solid-svg-icons'
import type { ResolvedSubscription } from '@/services/notifications/subscription/types'
import type { ExpandedNotificationChannel, NotificationMethodGeneral } from '@/services/notifications/types'

export type SubscribableChannel = Pick<ExpandedNotificationChannel, 'id' | 'name' | 'description' | 'availableMethods'>

const includeChildrenText = 'Bruk også for underkanalene'

const UpdateNotificationSubscriptionSubmitter = Submitter.fromCapability(
    { capability: notificationSubscriptionCapabilities.update, revertToDefaultsOnError: true },
    ({ Field, SaveWith }) => ({ availableMethods, hasChildren, channelName }: SubscriptionProps) => <>
        {/* The room at the end is for the icon of the save, which else lies over the button. */}
        <div className="flex items-center justify-between gap-x-4 pr-6">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
                {notificationMethodsArray.map(method => (availableMethods[method]
                    ? <Field
                        key={method}
                        kind="boolean"
                        name={method}
                        label={notificationMethodsDisplayMap[method]}
                        errorRoom={false}
                    />
                    : <span key={method}>
                        <Checkbox disabled label={notificationMethodsDisplayMap[method]} />
                        <Field kind="hidden" name={method} label={notificationMethodsDisplayMap[method]} />
                    </span>))}
            </div>
            {hasChildren ? <SaveWith
                sends={{ includeChildren: true }}
                title={includeChildrenText}
                aria-label={includeChildrenText}
                confirmation={`Vil du bruke valgene for «${channelName}» på alle underkanalene også? `
                    + 'Egne valg for underkanalene fjernes.'}
                className={buttonClassName({ variant: 'icon', color: 'neutral' })}
            >
                <FontAwesomeIcon icon={faSitemap} />
            </SaveWith> : <span className="
                hidden shrink-0 size-8
                @4xl:block
            " />}
        </div>
        <Form.SaveStatus />
    </>,
)

/**
 * The user's subscription to one channel: a method per checkbox, which saves the channel alone when it is
 * changed, and a button that saves it for the channels under it too, as far as each offers the methods.
 */
export default function UpdateNotificationSubscription({
    userId,
    channel,
    subscription,
    inherited,
    hasChildren,
    depth = 0,
    fold,
}: {
    userId: number,
    channel: SubscribableChannel,
    /** The user's subscription to the channel as it resolves. */
    subscription: ResolvedSubscription | undefined,
    /** Whether it follows a channel above, since the user has chosen nothing for this one. */
    inherited: boolean,
    hasChildren: boolean,
    /** How far under the top of a tree the channel sits; a channel under another is marked. */
    depth?: number,
    /** Given a row whose sub-channels are folded under it. */
    fold?: Fold,
}) {
    // Text and checkboxes in one line where the row has room for both, stacked where it has not.
    return <div className="@container py-3">
        <div className="
            flex flex-col gap-3
            @4xl:flex-row @4xl:items-center @4xl:gap-x-6
        ">
            <div className="
                min-w-0
                @4xl:flex-1
            ">
                <span className="inline-flex items-center">
                    {depth > 0 && <span className={treeConnectorClassName} aria-hidden="true" />}
                    <b>{channel.name}</b>
                    {fold && <FoldButton {...fold} channelName={channel.name} />}
                </span>
                {channel.description && (
                    <span className="block mt-1 text-s text-base-content/80">{channel.description}</span>
                )}
                {inherited && (
                    <span className="block mt-1 text-s text-base-content/80">
                        Følger kanalen over til du velger noe her.
                    </span>
                )}
            </div>
            {/* Saving refreshes the page, since a save changes the rows that follow this one. */}
            <Form.Form
                submitter={Submitter.bind(UpdateNotificationSubscriptionSubmitter, {
                    params: { userId, channelId: channel.id },
                    authorizerData: { userId, hasChannelAccess: subscription?.hasAccess ?? false },
                })}
                props={{ availableMethods: channel.availableMethods, hasChildren, channelName: channel.name }}
                defaultValues={subscription?.methods ?? allNotificationMethodsOff}
                autosave
                errorRoom={false}
                refreshOnSuccess
                className="@4xl:shrink-0 @4xl:w-auto"
            />
        </div>
        {/* Last in the row, so that nothing above the sub-channels moves when it goes as they are opened. */}
        {fold && !fold.open && fold.mark && (
            <span className="block mt-1 text-s text-base-content/80">{fold.mark}</span>
        )}
    </div>
}

function FoldButton({ open, toggle, subChannelsId, channelName }: Fold & { channelName: string }) {
    return <button
        type="button"
        onClick={toggle}
        title={open ? 'Skjul underkanalene' : 'Vis underkanalene'}
        aria-label={`Underkanaler av ${channelName}`}
        aria-expanded={open}
        aria-controls={open ? subChannelsId : undefined}
        className={buttonClassName({ variant: 'icon', color: 'neutral', className: 'mx-1' })}
    >
        <FontAwesomeIcon icon={faChevronRight} className={`
            transition-transform duration-300
            ${open ? 'rotate-90' : ''}
        `} />
    </button>
}

type Fold = {
    open: boolean,
    toggle: () => void,
    /** The id of what is unfolded. */
    subChannelsId: string,
    /** What the folded row says of the channels under it, see `subChannelsMark`. */
    mark: string | null,
}

type SubscriptionProps = { availableMethods: NotificationMethodGeneral, hasChildren: boolean, channelName: string }
