import {
    DestroyPromoSubmitter,
    UpdatePromoImageSubmitter,
    UpdatePromoSubmitter,
} from '@/app/(omegaweb)/admin/promo/PromoSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { buttonClassName } from '@/components/UI/buttonClassName'
import PopUp from '@/components/PopUp/PopUp'
import Image from '@/components/Image/Image'
import { promoServerCapabilities } from '@/capabilities/promo/serverCapabilities'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ id: string }>) => {
        const promo = await promoServerCapabilities.read({ params: { promoId: Number(params.id) } })
        return { promo }
    },
    metadata: ({ promo }) => ({ title: `Rediger promo: ${promo.title}` }),
    render: ({ data: { promo } }) => (
        <PageWrapper>
            <div className="flex flex-col items-start gap-2 mb-4">
                <Image width={400} image={promo.image} hideCredit hideCopyRight />
                <Form.Allowed submitter={UpdatePromoImageSubmitter}>
                    <PopUp
                        popUpKey="EditPromoImage"
                        showButtonContent="Endre bilde"
                        showButtonClass={buttonClassName({
                            color: 'neutral',
                            size: 's',
                            className: 'block whitespace-nowrap',
                        })}
                    >
                        <Form.Form
                            submitter={Submitter.bind(UpdatePromoImageSubmitter, { params: { promoId: promo.id } })}
                            title="Endre bilde for promo"
                            submitText="Last opp"
                            refreshOnSuccess
                            closePopUpOnSuccess="EditPromoImage"
                            defaultValues={{
                                imageName: promo.image.name,
                                imageAlt: promo.image.alt,
                                imageLicenseId: null,
                            }}
                        />
                    </PopUp>
                </Form.Allowed>
            </div>
            <Form.Form
                submitter={Submitter.bind(UpdatePromoSubmitter, { params: { promoId: promo.id } })}
                title="Oppdater promo"
                submitText="Oppdater promo"
                refreshOnSuccess
                defaultValues={{
                    title: promo.title,
                    text: promo.text,
                    link: promo.link,
                    startDate: promo.startDate,
                    endDate: promo.endDate,
                }}
            />
            <Form.Form
                submitter={Submitter.bind(DestroyPromoSubmitter, { params: { promoId: promo.id } })}
                title="Slett promo"
                submitText="Slett promo"
                submitColor="error"
                confirmation={{
                    confirm: true,
                    text: `
                        Er du sikker på at du vil slette promoen "${promo.title}"?
                        Dette kan ikke angres.
                    `
                }}
            />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
