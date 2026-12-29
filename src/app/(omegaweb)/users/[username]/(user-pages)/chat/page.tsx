import { texts } from './texts'
import Card from '@/components/UI/Card'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import { chatUserServerCapabilities } from '@/capabilities/chat/users/serverCapabilities'
import { manualChatSpaceServerCapabilities } from '@/capabilities/manualChat/serverCapabilities'
import {
    notificationSubscriptionServerCapabilities,
} from '@/capabilities/notifications/subscription/serverCapabilities'
import { allNotificationMethodsOff } from '@/services/notifications/constants'
import { chatClientOrigin } from '@/services/chat/constants'
import { chatServerCapabilities } from '@/capabilities/chat/serverCapabilities'
import SiteLink from '@/components/SiteLink/SiteLink'
import UpdateNotificationSubscription from '@/components/Notifications/UpdateNotificationSubscription'
import { serverPage } from '@/app/ServerPage'
import { appHref, externalHref } from '@/lib/sites/href'
import { omegaLinks } from '@/app/(omegaweb)/links'
import type { PageOperationArgs } from '@/app/ServerPage'
import type { SubscribableChannel } from '@/components/Notifications/UpdateNotificationSubscription'

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ username: string }>) => {
        const { profile } = await getProfileForUserPage(params, 'chat', session)
        const ofUser = { params: { userId: profile.user.id } }
        const [{ hasChatAccount, spaces }, administeredSpaces, chatChannel, directAndGroupChannel] = await Promise.all([
            chatUserServerCapabilities.readSpaces(ofUser),
            manualChatSpaceServerCapabilities.readAdministered(ofUser),
            chatServerCapabilities.chatNotificationChannel({}),
            chatServerCapabilities.chatDirectAndGroupNotificationChannel({}),
        ])
        const subscriptions = await notificationSubscriptionServerCapabilities.read({
            params: {
                userId: profile.user.id,
                channelIds: [
                    chatChannel.id,
                    directAndGroupChannel.id,
                    ...spaces.flatMap(space => [space.mentionsNotificationChannel.id, space.allNotificationChannel.id]),
                ],
            },
        })
        return {
            userId: profile.user.id,
            hasChatAccount,
            spaces,
            subscriptions,
            administeredSpaces,
            chatChannel,
            directAndGroupChannel,
            chatClientOrigin,
        }
    },
    render: ({ data, pickText }) => {
        const { userId, hasChatAccount, spaces, subscriptions, administeredSpaces, chatClientOrigin: chat } = data
        const subscriptionTo = (
            channel: SubscribableChannel,
            { shownAs = channel.name, hasChildren = false, depth = 0 }: {
                shownAs?: string,
                hasChildren?: boolean,
                depth?: number,
            } = {},
        ) => {
            const subscription = subscriptions.find(candidate => candidate.channelId === channel.id)
            return (
                <UpdateNotificationSubscription
                    userId={userId}
                    channel={{ ...channel, name: shownAs }}
                    methods={subscription?.methods ?? allNotificationMethodsOff}
                    inherited={!subscription?.explicit}
                    hasChildren={hasChildren}
                    depth={depth}
                />
            )
        }

        return (
            <div className="flex flex-col gap-4">
                <Card className="flex flex-col gap-3">
                    <h2 className="m-0">{pickText(texts.chat)}</h2>
                    <p className="m-0">
                        {pickText(hasChatAccount ? texts.sameLogin : texts.accountAtFirstLogin)}
                    </p>
                    {chat && <SiteLink href={externalHref(chat)} target="_blank">{texts.openChat}</SiteLink>}
                </Card>

                <Card className="flex flex-col">
                    <h2 className="m-0">{pickText(texts.notifications)}</h2>
                    <p className="m-0 mt-3 text-base-content/80">
                        {pickText(texts.howChannelsFollow)}
                    </p>
                    {subscriptionTo(data.chatChannel, { hasChildren: true })}
                    {subscriptionTo(data.directAndGroupChannel, { depth: 1 })}
                </Card>

                <Card className="flex flex-col gap-3">
                    <h2 className="m-0">{pickText(texts.chatSpaces)}</h2>
                    {spaces.length === 0
                        ? <p className="m-0 text-base-content/80">{pickText(texts.inNoSpace)}</p>
                        : <>
                            <p className="m-0 text-base-content/80">
                                {pickText(texts.howToChoose)}
                            </p>
                            <ul className="m-0 p-0 list-none flex flex-col gap-4">
                                {spaces.map(space => (
                                    <li key={space.id} className="flex flex-col">
                                        <div className="flex flex-row flex-wrap items-baseline gap-x-3 gap-y-1">
                                            <span className="font-medium">{space.name}</span>
                                            {space.committee && (
                                                <SiteLink
                                                    href={omegaLinks.committee(space.committee)}
                                                    className="text-base-content/80"
                                                >
                                                    {texts.theCommittee}
                                                </SiteLink>
                                            )}
                                        </div>
                                        {subscriptionTo(space.mentionsNotificationChannel, {
                                            shownAs: pickText(texts.mentions),
                                        })}
                                        {subscriptionTo(space.allNotificationChannel, {
                                            shownAs: pickText(texts.otherMessages),
                                        })}
                                    </li>
                                ))}
                            </ul>
                        </>
                    }
                </Card>

                {administeredSpaces.length > 0 && (
                    <Card className="flex flex-col gap-3">
                        <h2 className="m-0">{pickText(texts.spacesYouRun)}</h2>
                        <ul className="m-0 p-0 list-none flex flex-col gap-2">
                            {administeredSpaces.map(space => (
                                <li key={space.id}>
                                    <SiteLink href={appHref(`/admin/chat-spaces/${space.id}`)}>{space.name}</SiteLink>
                                </li>
                            ))}
                        </ul>
                    </Card>
                )}
            </div>
        )
    },
})

export default page
export { generateMetadata }
