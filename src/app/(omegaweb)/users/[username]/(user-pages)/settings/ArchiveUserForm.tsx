import { ArchiveUserSubmitter } from './ArchiveUserSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'

type PropTypes = {
    userId: number,
    ownAccount: boolean,
}

/**
 * Archives the user, which shuts them out of the site until an admin lets them back in.
 */
export default function ArchiveUserForm({ userId, ownAccount }: PropTypes) {
    return (
        <Form.Form
            submitter={Submitter.bind(ArchiveUserSubmitter, { params: { id: userId }, authorizerData: { userId } })}
            navigateWith={{ ownAccount }}
            title="Arkiver bruker"
            submitText={ownAccount ? 'Arkiver kontoen min' : 'Arkiver brukeren'}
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
    )
}
