import { DestroyFlairSubmitter, UpdateFlairSubmitter } from '@/app/(omegaweb)/admin/flairs/AdminFlairSubmitters'
import { texts } from '@/app/(omegaweb)/admin/flairs/texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { flairServerCapabilities } from '@/capabilities/flairs/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import Flair from '@/components/Flair/Flair'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ id: string }>) =>
        flairServerCapabilities.read({ params: { flairId: Number(params.id) } }),
    metadata: (flair) => ({ title: texts.editFlair(flair.name) }),
    render: ({ data: flair }) => (
        <PageWrapper>
            <Flair flair={flair} width={200} />
            <Form.Form
                submitter={Submitter.bind(UpdateFlairSubmitter, { params: { flairId: flair.id } })}
                title={texts.updateFlair}
                submitText={texts.updateFlair}
                refreshOnSuccess
                defaultValues={{
                    name: flair.name,
                    color: { red: flair.colorR, green: flair.colorG, blue: flair.colorB },
                }}
            />
            <Form.Form
                submitter={Submitter.bind(DestroyFlairSubmitter, { params: { flairId: flair.id } })}
                title={texts.deleteFlair}
                submitText={texts.deleteFlair}
                submitColor="error"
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
