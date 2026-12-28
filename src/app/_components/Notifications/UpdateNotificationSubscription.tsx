'use client'
import { treeConnectorClassName } from './constants'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import Checkbox from '@/components/UI/Checkbox'
import { notificationSubscriptionCapabilities } from '@/capabilities/notifications/subscription/capabilities'
import {
    allNotificationMethodsOff,
    notificationMethodsArray,
    notificationMethodsDisplayMap,
} from '@/services/notifications/constants'
import type { ResolvedSubscription } from '@/services/notifications/subscription/types'
import type { ExpandedNotificationChannel, NotificationMethodGeneral } from '@/services/notifications/types'

export type SubscribableChannel = Pick<ExpandedNotificationChannel, 'id' | 'name' | 'description' | 'availableMethods'>

const UpdateNotificationSubscriptionSubmitter = Submitter.fromCapability(
    { capability: notificationSubscriptionCapabilities.update },
    ({ Field, Submit }) => ({ availableMethods, hasChildren }: SubscriptionProps) => <>
        <Form.Text className="flex flex-wrap items-center gap-x-6 gap-y-1 mr-2">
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
        </Form.Text>
        <div className="flex flex-wrap items-start gap-x-2">
            <Submit sends={{ includeChildren: false }}>Lagre</Submit>
            {hasChildren && <Submit sends={{ includeChildren: true }} color="neutral">Med underkanaler</Submit>}
        </div>
    </>,
)

/**
 * The user's subscription to one channel: a method per checkbox, saved for the channel alone or
 * for the channels under it too, as far as each offers the methods.
 */
export default function UpdateNotificationSubscription({
    userId,
    channel,
    subscription,
    inherited,
    hasChildren,
    depth = 0,
}: {
    userId: number,
    channel: SubscribableChannel,
    /** The user's subscription to the channel as it resolves. */
    subscription: ResolvedSubscription | undefined,
    /** Whether it follows a channel above, since the user has not saved this one. */
    inherited: boolean,
    hasChildren: boolean,
    /** How far under the top of a tree the channel sits; a channel under another is marked. */
    depth?: number,
}) {
    // Text, checkboxes and buttons in one line where the row has room for all three, stacked where it has not.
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
                </span>
                {channel.description && (
                    <span className="block mt-1 text-s text-base-content/80">{channel.description}</span>
                )}
                {inherited && (
                    <span className="block mt-1 text-s text-base-content/80">Følger kanalen over til du lagrer her.</span>
                )}
            </div>
            {/* Saving refreshes the page, since a save with the sub-channels changes other rows. */}
            <Form.Form
                submitter={Submitter.bind(UpdateNotificationSubscriptionSubmitter, {
                    params: { userId, channelId: channel.id },
                    authorizerData: { userId, hasChannelAccess: subscription?.hasAccess ?? false },
                })}
                props={{ availableMethods: channel.availableMethods, hasChildren }}
                defaultValues={{ ...(subscription?.methods ?? allNotificationMethodsOff), includeChildren: false }}
                submitButton={false}
                refreshOnSuccess
                className="
                    flex flex-col gap-2
                    @4xl:flex-row @4xl:items-center @4xl:gap-x-4 @4xl:shrink-0 @4xl:w-auto
                "
            />
        </div>
    </div>
}

type SubscriptionProps = { availableMethods: NotificationMethodGeneral, hasChildren: boolean }
