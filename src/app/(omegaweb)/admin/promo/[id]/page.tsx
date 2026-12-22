import {
    DestroyPromoSubmitter,
    UpdatePromoImageSubmitter,
    UpdatePromoSubmitter,
} from '@/app/(omegaweb)/admin/promo/PromoSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { buttonClassName } from '@/components/UI/buttonClassName'
import PopUp from '@/components/PopUp/PopUp'
import Image from '@/components/Image/Image'
import { promoOperations } from '@/services/promo/operations'
import { licenseOperations } from '@/services/licenses/operations'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { appHref } from '@/lib/sites/href'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ id: string }>) => {
        const [promo, licenses] = await Promise.all([
            promoOperations.read({ params: { promoId: Number(params.id) } }),
            licenseOperations.readAll({}),
        ])
        return { promo, licenses }
    },
    metadata: ({ promo }) => ({ title: `Rediger promo: ${promo.title}` }),
    render: ({ data: { promo, licenses } }) => (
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
                            defaultValues={{ imageLicenseId: null }}
                            props={{ licenses }}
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
                navigateWith={appHref('/admin/promo')}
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
