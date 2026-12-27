import { CreateMailingListSubmitter } from './MailingListSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'

/** The form creating a mailing list; who the creator makes the owners is checked on submit. */
export default function CreateMailingList({ config }: { config: MailServerPagesConfig }) {
    return <Form.Form
        submitter={Submitter.bind(CreateMailingListSubmitter, { authorizerData: { ownerVisibility: { requirements: [] } } })}
        title="Opprett ny e-postliste"
        submitText="Opprett"
        navigateWith={config}
        refreshOnSuccess
    />
}
