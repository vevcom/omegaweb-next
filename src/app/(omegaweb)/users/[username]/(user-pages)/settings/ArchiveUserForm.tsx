import { texts } from './texts'
import { ArchiveUserSubmitter } from './ArchiveUserSubmitters'
import UserProfileSettingsCard from './UserProfileSettingsCard'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'

type PropTypes = {
    userId: number,
    ownAccount: boolean,
}

/**
 * Archives the user, which shuts them out of the site until an admin lets them back in.
 */
export default function ArchiveUserForm({ userId, ownAccount }: PropTypes) {
    const archive = Submitter.bind(ArchiveUserSubmitter, { authorizerData: { userId } })

    return (
        <Form.Allowed submitter={archive}>
            <UserProfileSettingsCard>
                <Form.Form
                    submitter={Submitter.bind(archive, { params: { id: userId } })}
                    navigateWith={{ ownAccount }}
                    title={texts.archiveUser}
                    submitText={ownAccount ? texts.archiveMyAccount : texts.archiveTheUser}
                    submitColor="error"
                    confirmation={{
                        confirm: true,
                        text: ownAccount
                            ? 'Er du sikker på at du vil arkivere kontoen din? Du kan ikke logge inn igjen, '
                                + 'og bare en administrator kan åpne den igjen.'
                            : 'Er du sikker på at du vil arkivere brukeren? De kan ikke logge inn igjen før '
                                + 'en administrator åpner kontoen igjen.',
                    }}
                />
            </UserProfileSettingsCard>
        </Form.Allowed>
    )
}
