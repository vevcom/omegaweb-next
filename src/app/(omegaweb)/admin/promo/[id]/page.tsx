import {
    DestroyPromoSubmitter,
    UpdatePromoField,
    UpdatePromoImageField,
    UpdatePromoImageSubmitter,
    UpdatePromoSubmitter,
} from '@/app/(omegaweb)/admin/promo/promoSubmitters'
import { buttonClassName } from '@/components/UI/buttonClassName'
import PopUp from '@/components/PopUp/PopUp'
import Image from '@/components/Image/Image'
import { licenseOptions } from '@/components/LicenseChooser/licenseOptions'
import { promoOperations } from '@/services/promo/operations'
import { licenseOperations } from '@/services/licenses/operations'
import { promoCapabilities } from '@/capabilities/promo/capabilities'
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
    capabilities: () => ({
        canUpdatePromoImage: { capability: promoCapabilities.updateImage },
    }),
    metadata: ({ promo }) => ({ title: `Rediger promo: ${promo.title}` }),
    render: ({ data: { promo, licenses }, capabilities }) => (
        <PageWrapper>
            <div className="flex flex-col items-start gap-2 mb-4">
                <Image width={400} image={promo.image} hideCredit hideCopyRight />
                {capabilities.canUpdatePromoImage.authorized &&
                <PopUp
                    popUpKey="EditPromoImage"
                    showButtonContent="Endre bilde"
                    showButtonClass={buttonClassName({
                        color: 'neutral',
                        size: 's',
                        className: 'block whitespace-nowrap',
                    })}
                >
                    <UpdatePromoImageSubmitter
                        params={{ promoId: promo.id }}
                        title="Endre bilde for promo"
                        submitText="Last opp"
                        refreshOnSuccess
                        closePopUpOnSuccess="EditPromoImage"
                        defaultValues={{ imageLicenseId: null }}
                    >
                        <UpdatePromoImageField kind="string" name="imageName" label="Navn" />
                        <UpdatePromoImageField kind="string" name="imageAlt" label="Alternativ tekst" />
                        <UpdatePromoImageField kind="string" name="imageCredit" label="Kreditert" />
                        <UpdatePromoImageField
                            kind="select"
                            name="imageLicenseId"
                            label="Lisens"
                            options={licenseOptions(licenses)}
                        />
                        <UpdatePromoImageField kind="file" name="imageFile" label="Fil" />
                    </UpdatePromoImageSubmitter>
                </PopUp>
                }
            </div>
            <UpdatePromoSubmitter
                params={{ promoId: promo.id }}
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
            >
                <UpdatePromoField kind="string" name="title" label="Tittel" />
                <UpdatePromoField kind="text" name="text" label="Tekst" />
                <UpdatePromoField kind="string" name="link" label="Lenke" />
                <UpdatePromoField kind="date" name="startDate" label="Fra" includeTime />
                <UpdatePromoField kind="date" name="endDate" label="Til" includeTime />
            </UpdatePromoSubmitter>
            <DestroyPromoSubmitter
                params={{ promoId: promo.id }}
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
