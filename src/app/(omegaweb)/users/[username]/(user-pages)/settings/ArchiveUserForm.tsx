import { ArchiveUserSubmitter } from './archiveUserSubmitters'
import { Form } from '@/components/Form/Declared/Form'

type PropTypes = {
    userId: number,
    ownAccount: boolean,
}

/**
 * Archives the user, which shuts them out of the site until an admin lets them back in.
 */
export default function ArchiveUserForm({ userId, ownAccount }: PropTypes) {
    return (
        <ArchiveUserSubmitter
            params={{ id: userId }}
            authorizerData={{ userId }}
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
        >
            <Form.Text>
                <p>
                    En arkivert bruker kan ikke logge inn, får ingen e-post eller varsler, og vises ikke i
                    brukerlister. Dataene beholdes, og en administrator kan åpne kontoen igjen.
                </p>
            </Form.Text>
        </ArchiveUserSubmitter>
    )
}
