import { texts } from './texts'
import ContactInfoForm from './ContactInfoForm'
import { usePickText } from '#pickText'
import { careersAuthLinks } from '@/app/(careers)/career/(auth)/links'
import { careerLinks } from '@/app/(careers)/links'
import { careerEventKinds } from '@/app/(careers)/eventKinds'
import { eventKinds } from '@/services/events/kinds'
import { eventHomeLinks, eventLinks } from '@/pageKits/events/links'
import { eventHomePages } from '@/pageKits/events/homePages'
import { badgeClassName, sectionHeadingClassName } from '@/app/(careers)/_lib/careersClassNames'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { ClassLevelConfig } from '@/services/groups/constants'
import { dotServerCapabilities } from '@/capabilities/dots/serverCapabilities'
import { eventRegistrationServerCapabilities } from '@/capabilities/events/registration/serverCapabilities'
import { careersServerCapabilities } from '@/capabilities/careers/serverCapabilities'
import {
    notificationSubscriptionServerCapabilities,
} from '@/capabilities/notifications/subscription/serverCapabilities'
import { allNotificationMethodsOff } from '@/services/notifications/constants'
import { Smorekopp } from '@/services/error'
import { displayDate } from '@/lib/dates/displayDate'
import { serverPage } from '@/app/ServerPage'
import { siteRedirect } from '@/app/domainContextOfRequest'
import SiteLink from '@/components/SiteLink/SiteLink'
import UpdateNotificationSubscription from '@/components/Notifications/UpdateNotificationSubscription'
import { Fragment } from 'react'
import type { ReactNode } from 'react'
import type { LanguageText } from '@/lib/languages'

function Section({ title, children }: { title: LanguageText, children: ReactNode }) {
    return (
        <section className="
            p-8 bg-base-200 border border-careers-line
            max-mobile:p-6
        ">
            <h2 className="mb-6 text-l text-careers-navy">{usePickText()(title)}</h2>
            {children}
        </section>
    )
}

/** The career site's page for the logged in user: their details, their registrations and their dots. */
const { page, generateMetadata } = serverPage({
    operation: async ({ session }) => {
        const { companyUser } = session
        if (companyUser) await siteRedirect(careerLinks.companyUser(companyUser.company, companyUser))
        if (!session.user) throw new Smorekopp('UNAUTHENTICATED')
        const userId = session.user.id

        const channels = await Promise.all([
            careersServerCapabilities.contactorNotificationChannel({}),
            ...Object.values(careersServerCapabilities.eventKindNotificationChannels).map(read => read({})),
        ])
        const [user, profile, registrations, dots, subscriptions] = await Promise.all([
            userServerCapabilities.read({ params: { id: userId } }),
            userServerCapabilities.readProfile({ params: { username: session.user.username } }),
            eventRegistrationServerCapabilities.readUpcomingOfUser({
                params: { userId, kinds: careerEventKinds },
            }),
            dotServerCapabilities.readForUser({ params: { userId, onlyActive: true } }),
            notificationSubscriptionServerCapabilities.read({
                params: { userId, channelIds: channels.map(channel => channel.id) },
            }),
        ])

        return { user, profile, registrations, dots, channels, subscriptions }
    },
    metadata: () => ({ title: texts.myPage }),
    render: ({ data: { user, profile, registrations, dots, channels, subscriptions }, pickText }) => (
        <div className="flex flex-col gap-8 max-w-3xl py-16">
            <div>
                <span className={`
                    ${badgeClassName}
                    text-careers-accent-dark
                `}>{pickText(texts.myPage)}</span>
                <h1 className={`
                    ${sectionHeadingClassName}
                    text-careers-navy
                `}>{user.firstname} {user.lastname}</h1>
                <p className="mt-2 text-m text-base-content/80">{user.email}</p>
            </div>

            <Section title={texts.myRegistrations}>
                {registrations.length === 0 ? (
                    <p className="text-m text-base-content/80">
                        Du er ikke påmeldt noen kommende arrangementer. Se{' '}
                        {careerEventKinds.map((kind, index) => <Fragment key={kind}>
                            {index > 0 && (index === careerEventKinds.length - 1 ? ' og ' : ', ')}
                            <SiteLink href={eventLinks(eventHomePages[kind]).list()}>
                                {eventHomePages[kind].titles.current.toLowerCase()}
                            </SiteLink>
                        </Fragment>)}.
                    </p>
                ) : (
                    <ul className="flex flex-col list-none divide-y divide-careers-line">
                        {registrations.map(registration => (
                            <li key={registration.id} className="flex flex-wrap items-baseline gap-x-4 py-3">
                                <SiteLink
                                    href={eventHomeLinks(registration.event).event(registration.event)}
                                    className="text-m font-semibold text-careers-navy"
                                >
                                    {registration.event.name}
                                </SiteLink>
                                <span className="text-s text-base-content/80">
                                    {careerEventKinds.length > 1 && `${eventKinds[registration.event.kind].name} · `}
                                    {displayDate(registration.event.eventStart)}
                                    {registration.event.location && ` · ${registration.event.location}`}
                                </span>
                                {registration.onWaitingList && (
                                    <span className="text-s font-semibold text-warning">{pickText(texts.waitingList)}</span>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </Section>

            <Section title={texts.studies}>
                <dl className="
                    grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-m
                    [&>dt]:text-base-content/80
                ">
                    <dt>{pickText(texts.class)}</dt>
                    <dd>{profile.class ? ClassLevelConfig[profile.class.level].name : pickText(texts.noClass)}</dd>
                    <dt>{pickText(texts.studyProgramme)}</dt>
                    <dd>
                        {profile.groups.activeStudyProgrammes.length === 0
                            ? pickText(texts.noStudyProgramme)
                            : profile.groups.activeStudyProgrammes.map(({ studyProgramme }) => (
                                <span key={studyProgramme.id} className="block">
                                    {studyProgramme.name} ({studyProgramme.code})
                                </span>
                            ))}
                    </dd>
                </dl>
            </Section>

            <Section title={texts.contactInfo}>
                <ContactInfoForm username={user.username} mobile={user.mobile} allergies={user.allergies} />
            </Section>

            <Section title={texts.notificationsFromContactor}>
                <div className="flex flex-col gap-6">
                    {channels.map(channel => {
                        const subscription = subscriptions.find(candidate => candidate.channelId === channel.id)
                        return <UpdateNotificationSubscription
                            key={channel.id}
                            userId={user.id}
                            channel={channel}
                            methods={subscription?.methods ?? allNotificationMethodsOff}
                            inherited={!subscription?.explicit}
                            hasChildren={channels.some(other => other.parentId === channel.id)}
                            depth={channels.some(other => other.id === channel.parentId) ? 1 : 0}
                        />
                    })}
                </div>
            </Section>

            <Section title={texts.dots}>
                {dots.length === 0 ? (
                    <p className="text-m text-base-content/80">{pickText(texts.noDots)}</p>
                ) : (
                    <ul className="flex flex-col list-none divide-y divide-careers-line">
                        {dots.map(dot => (
                            <li key={dot.id} className="flex flex-col gap-1 py-3">
                                <span className="text-m font-semibold">{dot.reason}</span>
                                <span className="text-s text-base-content/80">
                                    {pickText(texts.dotsLeft({
                                        left: dot.valueLeft,
                                        given: dot.value,
                                        lastExpires: displayDate(
                                            dot.expiryForEachDotValue[dot.expiryForEachDotValue.length - 1],
                                            false,
                                        ),
                                    }))}
                                </span>
                            </li>
                        ))}
                    </ul>
                )}
            </Section>

            <SiteLink href={careersAuthLinks.logout()} className="self-start text-m text-base-content/80">
                {texts.logOut}
            </SiteLink>
        </div>
    ),
})

export default page
export { generateMetadata }
