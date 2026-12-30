import UserProfile, { profileGroupSectionClassName, profileLabelClassName } from '@/components/User/UserProfile'
import { userServerCapabilities } from '@/capabilities/users/serverCapabilities'
import { flairServerCapabilities } from '@/capabilities/flairs/serverCapabilities'
import { chatUserServerCapabilities } from '@/capabilities/chat/users/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import { RelationshipStatus } from '@/prisma-generated-pn-types'
import DirectMessageButton from '@/app/(omegaweb)/users/[username]/DirectMessageButton'
import SiteLink from '@/components/SiteLink/SiteLink'
import { siteRedirect } from '@/app/domainContextOfRequest'
import { committeeRoutes } from '@/app/(omegaweb)/committees/routes'
import { interestGroupRoutes } from '@/app/(omegaweb)/interest-groups/routes'
import { omegaRoutes } from '@/app/(omegaweb)/routes'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import { omegaAuthPages } from '@/app/(omegaweb)/(auth)/config'
import { signInHref } from '@/pageKits/auth/flowHrefs'
import React from 'react'

const { page, generateMetadata } = serverPage({
    route: userRoutes.user,
    operation: async ({ params, session }) => {
        if (params.username === 'me') {
            // The login lands here, and would send a company user straight back.
            if (session.companyUser) await siteRedirect(omegaRoutes.frontpage)
            await siteRedirect(session.user ? userRoutes.user(session.user) : signInHref(omegaAuthPages))
        }

        const profile = await userServerCapabilities.readProfile({
            params: { username: params.username },
        })
        const flairs = await flairServerCapabilities.readUserFlairs({ params: { userId: profile.user.id } })
        const isOwnProfile = profile.user.id === session.user?.id
        const directMessage = isOwnProfile
            ? null
            : await chatUserServerCapabilities.readDirectMessage({ params: { userId: profile.user.id } })

        return {
            profile,
            directMessage,
            flairs: [...flairs].sort((flairOne, flairTwo) => flairOne.rank - flairTwo.rank),
        }
    },
    metadata: () => ({ title: 'Profil' }),
    render: ({ data }) => {
        const { profile, flairs, directMessage } = data

        const { committeeMemberships, activeInterestGroups } = profile.groups

        // Newest order first: the history reads from the most recent membership downwards.
        const committeeMembershipsByOrder = [...committeeMemberships.active, ...committeeMemberships.historical]
            .sort((membershipOne, membershipTwo) => membershipTwo.order - membershipOne.order)

        const flairColour = {
            '--flairColor': flairs.length > 0
                ? `rgb(${flairs[0].colorR}, ${flairs[0].colorG}, ${flairs[0].colorB})`
                : 'transparent'
        } as React.CSSProperties

        return (
            <div className="h-full">
                <div className="h-full">
                    <div className="
                        relative h-full min-h-0 bg-base-100 rounded-round
                        before:content-[''] before:absolute before:inset-[calc(0.25rem*1.5)]
                        before:rounded-[calc(var(--rounding)-0.375rem)] before:border-4
                        before:border-[color:var(--flairColor,transparent)] before:pointer-events-none
                        [--notch:calc(3rem+var(--gap)+0.375rem)] [--cut:calc(100%-var(--notch)-var(--rounding)+0.75rem)]
                        [--clip:polygon(0_0,100%_0,100%_var(--cut),var(--cut)_var(--cut),var(--cut)_100%,0_100%)]
                        max-mobile:[[data-menu-notch]_&]:before:[clip-path:var(--clip)]
                    " style={flairColour}>
                        <div className="absolute inset-[calc(0.25rem*1.5+4px)] overflow-y-auto p-8">
                            <UserProfile
                                profile={profile}
                                highlights={
                                    <div className="flex flex-wrap gap-[0.5em]">
                                        {committeeMemberships.active.map(membership =>
                                            <div
                                                className="mt-[0.5em]"
                                                key={`${membership.committee.shortName}-${membership.order}`}
                                            >
                                                <SiteLink to={committeeRoutes.committee(membership.committee)}>
                                                    <p className="
                                                        rounded-[0.3em] p-[0.5em] bg-primary text-primary-content
                                                        inline-block
                                                    ">
                                                        {membership.title} i {membership.committee.name}
                                                    </p>
                                                </SiteLink>
                                            </div>
                                        )}
                                    </div>
                                }
                                groups={<>
                                    {committeeMembershipsByOrder.length > 0 && (
                                        <section className={profileGroupSectionClassName}>
                                            <h2>Komitémedlemskap:</h2>
                                            {committeeMembershipsByOrder.map(membership =>
                                                <SiteLink
                                                    key={`${membership.committee.shortName}-${membership.order}`}
                                                    to={committeeRoutes.committee(membership.committee)}
                                                    className="no-underline group"
                                                >
                                                    <p className="
                                                        text-primary
                                                        group-hover:underline
                                                    ">
                                                        {membership.title} uudaf {membership.order}´dis orden i{' '}
                                                        {membership.committee.name}
                                                    </p>
                                                </SiteLink>
                                            )}
                                        </section>
                                    )}

                                    {activeInterestGroups.length > 0 && (
                                        <section className={profileGroupSectionClassName}>
                                            <h2>Aktive interessegruppemedlemskap:</h2>
                                            {activeInterestGroups.map(membership =>
                                                <SiteLink
                                                    key={`${membership.interestGroup.id}-${membership.order}`}
                                                    to={interestGroupRoutes.interestGroup(membership.interestGroup)}
                                                    className="no-underline group"
                                                >
                                                    <p className="
                                                        text-primary
                                                        group-hover:underline
                                                    ">
                                                        {membership.title} uudaf {membership.order}´dis orden i{' '}
                                                        {membership.interestGroup.name}
                                                    </p>
                                                </SiteLink>
                                            )}
                                        </section>
                                    )}
                                </>}
                                actions={<>
                                    {directMessage?.chatIsSetUp && (
                                        <DirectMessageButton
                                            url={directMessage.url}
                                            firstname={profile.user.firstname}
                                        />
                                    )}
                                </>}
                                details={<>
                                    {(profile.user.relationshipStatus !== RelationshipStatus.NOT_SPECIFIED) &&
                                    <p>
                                        <span className={profileLabelClassName}>Sivilstatus: </span>
                                        {profile.user.relationshipStatusText ? profile.user.relationshipStatusText :
                                            profile.user.relationshipStatus === RelationshipStatus.SINGLE && 'Singel' ||
                                            profile.user.relationshipStatus === RelationshipStatus.ITS_COMPLICATED
                                                && 'Det er komplisert' ||
                                            profile.user.relationshipStatus === RelationshipStatus.TAKEN && 'I et forhold'
                                        }

                                    </p>
                                    }


                                    <p>
                                        <span className={profileLabelClassName}>E-post:</span>
                                        {profile.user.email}
                                    </p>
                                    <p>
                                        <span className={profileLabelClassName}>Brukernavn:</span>
                                        {profile.user.username}
                                    </p>
                                </>}
                            />
                        </div>
                        {/* The frame's way round the notch of the menu button: an arc, and a corner at each end. */}
                        <div aria-hidden className="
                            hidden absolute inset-0 pointer-events-none
                            max-mobile:[[data-menu-notch]_&]:block
                            *:absolute *:border-[color:var(--flairColor,transparent)]
                        ">
                            <div className="
                                right-[0.375rem] bottom-(--notch) size-[calc(var(--rounding)-0.375rem)] border-r-4
                                border-b-4 rounded-br-[calc(var(--rounding)-0.375rem)]
                            " />
                            <div className="
                                right-(--rounding) bottom-(--rounding) size-[calc(var(--notch)-var(--rounding)+4px)]
                                border-t-4 border-l-4 rounded-tl-[calc(var(--rounding)+var(--gap)+0.375rem+4px)]
                            " />
                            <div className="
                                right-(--notch) bottom-[0.375rem] size-[calc(var(--rounding)-0.375rem)] border-r-4
                                border-b-4 rounded-br-[calc(var(--rounding)-0.375rem)]
                            " />
                        </div>
                    </div>
                </div>
            </div>
        )
    },
})

export default page
export { generateMetadata }
