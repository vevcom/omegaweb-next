import Card from '@/components/UI/Card'
import Table from '@/components/Table/Table'
import { AssignFlairSubmitter, UnAssignFlairSubmitter } from '@/app/(omegaweb)/admin/flairs/AdminFlairSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { flairServerCapabilities } from '@/capabilities/flairs/serverCapabilities'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import { userRoutes } from '@/app/(omegaweb)/users/routes'
import { serverPage } from '@/app/ServerPage'
import Flair from '@/components/Flair/Flair'

const { page, generateMetadata } = serverPage({
    route: userRoutes.user.flairs,
    operation: async ({ params, session }) => {
        const { profile } = await getProfileForUserPage(params, 'flairs', session)

        const [usersFlairs, allFlairs] = await Promise.all([
            flairServerCapabilities.readUserFlairs({ params: { userId: profile.user.id } }),
            flairServerCapabilities.readAll({}),
        ])

        const flairs = allFlairs.map(flair => ({
            ...flair,
            assignedToUser: usersFlairs.some(userFlair => userFlair.id === flair.id)
        })).sort((flairOne, flairTwo) => flairOne.rank - flairTwo.rank)

        return { profile, flairs }
    },
    render: ({ data }) => (
        <Card>
            <p>
                Den øverste tildelte flairen vises først på brukerens profil og
                bestemmer fargen på brukerprofilen.
            </p>
            <Table>
                <thead>
                    <tr>
                        <th>Flair</th>
                        <th>Handling</th>
                    </tr>
                </thead>
                <tbody>
                    {data.flairs.map((flair) => (
                        <tr key={flair.id}>
                            <td>
                                <div className="
                                    flex items-center gap-4
                                    max-mobile:flex-col max-mobile:items-start max-mobile:gap-1
                                ">
                                    <Flair flair={flair} width={100} />
                                    {flair.name}
                                </div>
                            </td>
                            <td>
                                {flair.assignedToUser ? (
                                    <Form.Form
                                        submitter={Submitter.bind(UnAssignFlairSubmitter, {
                                            params: { userId: data.profile.user.id, flairId: flair.id },
                                        })}
                                        submitText="Fjern"
                                        submitColor="error"
                                        refreshOnSuccess
                                    />
                                ) : (
                                    <Form.Form
                                        submitter={Submitter.bind(AssignFlairSubmitter, {
                                            params: { userId: data.profile.user.id, flairId: flair.id },
                                        })}
                                        submitText="Tildel"
                                        submitColor="success"
                                        refreshOnSuccess
                                    />
                                )}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </Table>
        </Card>
    ),
})

export default page
export { generateMetadata }
