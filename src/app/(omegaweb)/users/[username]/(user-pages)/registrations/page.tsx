import UpcomingRegistrationRow from './UpcomingRegistrationRow'
import Card from '@/components/UI/Card'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { eventRegistrationServerCapabilities } from '@/capabilities/events/registration/serverCapabilities'
import { omegaEventRoutes } from '@/app/(omegaweb)/events/routes'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import { serverPage } from '@/app/ServerPage'
import SiteLink from '@/components/SiteLink/SiteLink'

const { page, generateMetadata } = serverPage({
    route: userRoutes.user.registrations,
    operation: async ({ params, session }) => {
        const { profile } = await getProfileForUserPage(params, 'registrations', session)
        const registrations = await eventRegistrationServerCapabilities.readUpcomingOfUser({
            params: { userId: profile.user.id, kinds: omegaEventPages.config.kindsToShow },
        })
        return { profile, registrations }
    },
    render: ({ data }) => (
        <Card className="min-h-full">
            <h2>Påmeldinger</h2>
            {data.registrations.length === 0 ? (
                <p>
                    Ingen påmeldinger til kommende arrangementer.{' '}
                    <SiteLink to={omegaEventRoutes.list}>Se hvad der hender</SiteLink>
                </p>
            ) : (
                <div className="row-list">
                    {data.registrations.map(registration => (
                        <UpcomingRegistrationRow
                            key={registration.id}
                            registration={registration}
                            pages={omegaEventPages}
                        />
                    ))}
                </div>
            )}
        </Card>
    ),
})

export default page
export { generateMetadata }
