import PageTitleSetter from '@/contexts/PageTitleSetter'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { serverLayout, withFallback, withPageSession } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import UserNavBar from '@/app/(omegaweb)/users/[username]/UserNavBar'
import { texts } from '@/app/(omegaweb)/users/[username]/texts'
import ScrollArea from '@/components/ScrollIndicator/ScrollArea'
import { textPicker } from '@/lib/languages'
import { notFound } from 'next/navigation'
import type { LayoutOperationArgs } from '@/app/ServerPage'
import type { PropTypes } from '@/app/(omegaweb)/users/[username]/page'
import type { Metadata } from 'next'
import type { SessionMaybeUser } from '@/auth/session/Session'
import type { PickText } from '@/lib/languages'
import type { PageTitle } from '@/contexts/PageTitle'

/** "Min side" with your name as subtitle on your own pages, "Navns sider" on someone else's. */
function userPagesTitle(
    user: { firstname: string, lastname: string, username: string },
    session: SessionMaybeUser,
    pickText: PickText,
): PageTitle {
    const name = `${user.firstname} ${user.lastname}`
    if (session.user?.username === user.username) return { title: pickText(texts.myPage), subtitle: name }
    return { title: pickText(texts.pagesOf(name)) }
}

export async function generateMetadata({ params }: PropTypes): Promise<Metadata> {
    return withPageSession(async (session) => {
        const paramUsername = (await params).username
        const username = paramUsername === 'me' ? session.user?.username : paramUsername
        if (!username) return {}

        const profile = await withFallback(userServerCapabilities.readProfile({ params: { username } }), null)
        if (!profile) return {}
        const { title, subtitle } = userPagesTitle(profile.user, session, textPicker(session.uiPreferences.language))
        return { title: subtitle ? `${title} | ${subtitle}` : title }
    })
}

export default serverLayout({
    operation: async ({ params, session }: LayoutOperationArgs<{ username: string }>) => {
        let username = params.username
        if (username === 'me') {
            if (!session.user) return notFound()
            username = session.user.username
        }

        // Guards the whole section: a username nobody may read gets no layout and no nav.
        const profile = await userServerCapabilities.readProfile({ params: { username } })
        return { username, user: profile.user }
    },
    render: ({ data: { username, user }, children, session, pickText }) => (
        <PageWrapper fillHeight transparent hideTitle>
            <PageTitleSetter {...userPagesTitle(user, session, pickText)} />
            <div className="grid grid-rows-[1fr_auto] gap-2 h-full relative">
                <main className="relative h-full min-h-0">
                    <ScrollArea className="absolute! inset-0">
                        {children}
                    </ScrollArea>
                </main>
                <UserNavBar username={username} userId={user.id} />
            </div>
        </PageWrapper>
    ),
})
