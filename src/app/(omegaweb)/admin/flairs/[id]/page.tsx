import { DestroyFlairSubmitter, UpdateFlairSubmitter } from '@/app/(omegaweb)/admin/flairs/AdminFlairSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { flairOperations } from '@/services/flairs/operations'
import { serverPage } from '@/app/ServerPage'
import Flair from '@/components/Flair/Flair'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { appHref } from '@/lib/sites/href'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ id: string }>) =>
        flairOperations.read({ params: { flairId: Number(params.id) } }),
    metadata: (flair) => ({ title: `Rediger flair: ${flair.name}` }),
    render: ({ data: flair }) => (
        <PageWrapper>
            <Flair flair={flair} width={200} />
            <Form.Form
                submitter={Submitter.bind(UpdateFlairSubmitter, { params: { flairId: flair.id } })}
                title="Oppdater flair"
                submitText="Oppdater flair"
                refreshOnSuccess
                defaultValues={{
                    name: flair.name,
                    color: { red: flair.colorR, green: flair.colorG, blue: flair.colorB },
                }}
            />
            <Form.Form
                submitter={Submitter.bind(DestroyFlairSubmitter, { params: { flairId: flair.id } })}
                title="Slett flair"
                submitText="Slett flair"
                submitColor="error"
                navigateWith={appHref('/admin/flairs')}
                confirmation={{
                    confirm: true,
                    text: `
                        Er du sikker på at du vil slette flairen "${flair.name}"?
                        Dette kan ikke angres, og alle brukere som har denne flairen, vil miste den.
                    `
                }}
            />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
