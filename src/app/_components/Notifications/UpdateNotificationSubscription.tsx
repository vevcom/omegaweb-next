'use client'
import { treeConnectorClassName } from './constants'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import Checkbox from '@/components/UI/Checkbox'
import { notificationSubscriptionCapabilities } from '@/capabilities/notifications/subscription/capabilities'
import { notificationMethodsArray, notificationMethodsDisplayMap } from '@/services/notifications/constants'
import { useState } from 'react'
import type { Colors } from '@/components/UI/SubmitButton'
import type { ExpandedNotificationChannel, NotificationMethodGeneral } from '@/services/notifications/types'
import type { MouseEvent } from 'react'

export type SubscribableChannel = Pick<ExpandedNotificationChannel, 'id' | 'name' | 'description' | 'availableMethods'>

const subscriptionKinds = {
    ...Form.kinds,
    /**
     * A button that submits the form with `sends` as its field's value, as a submit button's name and value do, and
     * tells `onPress` it was pressed.
     */
    press: Form.defineKind.controlled<PressSpec>(
        false,
        ({ label, field, sends, pressed, onPress, color }) => <div onClick={event => {
            if (!fromButton(event)) return
            field.set(sends)
            onPress(sends)
        }}>
            <Form.SubmitButton color={color} className="m-0" pressed={pressed}>{label}</Form.SubmitButton>
        </div>,
    ),
}

const subscriptionConfig = { capability: notificationSubscriptionCapabilities.update, kinds: subscriptionKinds }

const UpdateNotificationSubscriptionSubmitter = Submitter.fromCapability(
    subscriptionConfig,
    members => (props: SubscriptionProps) => <>
        <Form.Text className="flex flex-wrap items-center gap-x-6 gap-y-1 mr-2">
            {notificationMethodsArray.map(method => (props.availableMethods[method]
                ? <members.Field
                    key={method}
                    kind="boolean"
                    name={method}
                    label={notificationMethodsDisplayMap[method]}
                    errorRoom={false}
                />
                : <span key={method}>
                    <Checkbox disabled label={notificationMethodsDisplayMap[method]} />
                    <members.Field kind="hidden" name={method} label={notificationMethodsDisplayMap[method]} />
                </span>))}
        </Form.Text>
        <SubmitButtons members={members} props={props} />
    </>,
)

/**
 * The user's subscription to one channel: a method per checkbox, saved for the channel alone or
 * for the channels under it too, as far as each offers the methods.
 */
export default function UpdateNotificationSubscription({
    userId,
    channel,
    methods,
    inherited,
    hasChildren,
    depth = 0,
}: {
    userId: number,
    channel: SubscribableChannel,
    /** The methods the subscription resolves to. */
    methods: NotificationMethodGeneral,
    /** Whether they follow a channel above, since the user has not saved this one. */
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
                    authorizerData: { userId },
                })}
                props={{ availableMethods: channel.availableMethods, hasChildren }}
                defaultValues={{ ...methods, includeChildren: false }}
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

type PressSpec = {
    writes: boolean,
    props: { sends: boolean, pressed: boolean, onPress: (sends: boolean) => void, color?: Colors },
}

/**
 * "Lagre", and "Med underkanaler" where the channel has channels under it. Which was pressed last is held here and
 * not read from the field, since the form empties the field when it takes the defaults of the page refreshed by a
 * save, while the check mark still shows.
 */
function SubmitButtons({
    members: { Field },
    props: { hasChildren },
}: Submitter.BodyOf<typeof subscriptionConfig, SubscriptionProps>) {
    const [withChildren, setWithChildren] = useState(false)
    return <div className="flex flex-wrap items-start gap-x-2">
        <Field
            kind="press"
            name="includeChildren"
            sends={false}
            pressed={!withChildren}
            onPress={setWithChildren}
            label="Lagre"
            errorRoom={false}
        />
        {hasChildren && <Field
            kind="press"
            name="includeChildren"
            sends
            pressed={withChildren}
            onPress={setWithChildren}
            label="Med underkanaler"
            color="neutral"
            errorRoom={false}
        />}
    </div>
}

function fromButton(event: MouseEvent) {
    return event.target instanceof Element && event.target.closest('button') !== null
}
