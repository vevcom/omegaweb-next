import OwnersField from './OwnersField'
import { CreateMailingListField, CreateMailingListSubmitter } from './mailingListSubmitters'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'

/** The form creating a mailing list; who the creator makes the owners is checked on submit. */
export default function CreateMailingList({ config }: { config: MailServerPagesConfig }) {
    return <CreateMailingListSubmitter
        title="Opprett ny e-postliste"
        submitText="Opprett"
        authorizerData={{ ownerVisibility: { requirements: [] } }}
        navigateWith={config}
    >
        <CreateMailingListField kind="string" name="name" label="Navn" />
        <CreateMailingListField kind="string" name="description" label="Beskrivelse" />
        <OwnersField>
            <CreateMailingListField kind="owners" name="ownerRequirements" label="Eiere" />
        </OwnersField>
    </CreateMailingListSubmitter>
}
