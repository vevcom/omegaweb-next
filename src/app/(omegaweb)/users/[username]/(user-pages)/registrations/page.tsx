import UpcomingRegistrationRow from './UpcomingRegistrationRow'
import Card from '@/components/UI/Card'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import { omegaEventPages } from '@/app/(omegaweb)/events/config'
import { eventRegistrationServerCapabilities } from '@/capabilities/events/registration/serverCapabilities'
import { omegaEventLinks } from '@/app/(omegaweb)/events/links'
import { serverPage } from '@/app/ServerPage'
import SiteLink from '@/components/SiteLink/SiteLink'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ username: string }>) => {
        const { profile } = await getProfileForUserPage(params, 'registrations', session)
        const registrations = await eventRegistrationServerCapabilities.readUpcomingOfUser({
            params: { userId: profile.user.id, kinds: omegaEventPages.kindsToShow },
        })
        return { profile, registrations }
    },
    render: ({ data }) => (
        <Card className="min-h-full">
            <h2>Påmeldinger</h2>
            {data.registrations.length === 0 ? (
                <p>
                    Ingen påmeldinger til kommende arrangementer.{' '}
                    <SiteLink href={omegaEventLinks.list()}>Se hvad der hender</SiteLink>
                </p>
            ) : (
                <div className="row-list">
                    {data.registrations.map(registration => (
                        <UpcomingRegistrationRow
                            key={registration.id}
                            registration={registration}
                            config={omegaEventPages}
                        />
                    ))}
                </div>
            )}
        </Card>
    ),
})

export default page
export { generateMetadata }
