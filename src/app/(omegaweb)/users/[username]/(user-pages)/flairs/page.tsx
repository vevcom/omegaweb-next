import { texts } from './texts'
import Card from '@/components/UI/Card'
import { AssignFlairSubmitter, UnAssignFlairSubmitter } from '@/app/(omegaweb)/admin/flairs/AdminFlairSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { flairServerCapabilities } from '@/capabilities/flairs/serverCapabilities'
import { getProfileForUserPage } from '@/app/(omegaweb)/users/[username]/(user-pages)/getProfileForUserPage'
import { serverPage } from '@/app/ServerPage'
import Flair from '@/components/Flair/Flair'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ username: string }>) => {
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
    render: ({ data, pickText }) => (
        <Card>
            <div className="ohma-table overflow-x-auto">
                <p>{pickText(texts.topFlairIsShownFirst)}</p>
                <table>
                    <thead>
                        <tr>
                            <th>{pickText(texts.flair)}</th>
                            <th>{pickText(texts.action)}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {data.flairs.map((flair) => (
                            <tr key={flair.id}>
                                <td><Flair flair={flair} width={100} /></td>
                                <td>
                                    {flair.assignedToUser ? (
                                        <Form.Form
                                            submitter={Submitter.bind(UnAssignFlairSubmitter, {
                                                params: { userId: data.profile.user.id, flairId: flair.id },
                                            })}
                                            submitText={texts.remove}
                                            submitColor="error"
                                            refreshOnSuccess
                                        />
                                    ) : (
                                        <Form.Form
                                            submitter={Submitter.bind(AssignFlairSubmitter, {
                                                params: { userId: data.profile.user.id, flairId: flair.id },
                                            })}
                                            submitText={texts.assign}
                                            submitColor="success"
                                            refreshOnSuccess
                                        />
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </Card>
    ),
})

export default page
export { generateMetadata }
