import { UpdateCabinProductPriceForm } from './UpdateCabinProductPriceForm'
import {
    CreateCabinProductPriceSubmitter,
    DestroyCabinProductPriceSubmitter,
    UpdateCabinProductPriceSubmitter,
    UpdateCabinProductSubmitter,
} from '@/app/(omegaweb)/admin/cabin-product/CabinProductSubmitters'
import { Form } from '@/components/Form/Form'
import PopUp from '@/components/PopUp/PopUp'
import { Submitter } from '@/components/Submitter/Submitter'
import { AddHeaderItemPopUp, SettingsHeaderItemPopUp } from '@/app/_components/HeaderItems/HeaderItemPopUp'
import { cabinProductServerCapabilities } from '@/capabilities/cabin/product/serverCapabilities'
import { cabinPricePeriodServerCapabilities } from '@/capabilities/cabin/pricePeriod/serverCapabilities'
import PageWrapper from '@/app/_components/PageWrapper/PageWrapper'
import { serverPage } from '@/app/ServerPage'
import { displayDate } from '@/lib/dates/displayDate'
import SimpleTable from '@/app/_components/Table/SimpleTable'
import { displayAmount } from '@/lib/currency/convert'
import SiteLink from '@/components/SiteLink/SiteLink'
import { externalHref } from '@/lib/sites/href'
import type { PageOperationArgs } from '@/app/ServerPage'
import type { CabinProductPrice, PricePeriod } from '@/prisma-generated-pn-types'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ product: string }>) => {
        const [product, pricePeriods] = await Promise.all([
            cabinProductServerCapabilities.read({
                params: { id: parseInt(decodeURIComponent(params.product), 10) },
            }),
            cabinPricePeriodServerCapabilities.readUnreleasedPeriods({}),
        ])
        return { product, pricePeriods }
    },
    metadata: (data) => ({ title: data.product.name }),
    render: ({ data }) => (
        <PageWrapper
            headerItem={<>
                <Form.Allowed submitter={CreateCabinProductPriceSubmitter}>
                    <AddHeaderItemPopUp popUpKey="AddCabinProductPrice">
                        <UpdateCabinProductPriceForm
                            productId={data.product.id}
                            productType={data.product.type}
                            pricePeriods={data.pricePeriods}
                        />
                    </AddHeaderItemPopUp>
                </Form.Allowed>
                <Form.Allowed submitter={UpdateCabinProductSubmitter}>
                    <SettingsHeaderItemPopUp
                        scale={40}
                        popUpKey="UpdateCabinProduct"
                        ariaLabel={`Innstillinger for ${data.product.name}`}
                    >
                        <Form.Form
                            submitter={Submitter.bind(UpdateCabinProductSubmitter, { params: { id: data.product.id } })}
                            defaultValues={{ name: data.product.name }}
                            submitText="Endre navn"
                            refreshOnSuccess
                            closePopUpOnSuccess="UpdateCabinProduct"
                        />
                    </SettingsHeaderItemPopUp>
                </Form.Allowed>
            </>}
        >
            <div className="[&_p]:mt-[1rem]">
                <p>
                    Her bruker vi en egen syntaks for å skrive tidsintervallet en pris er gyldig i.
                    Syntaksen er inspirert av Cron, men tar bare med de tre siste feltene, siden vi bare bruker datoer.
                    Les mer her: <SiteLink href={externalHref('https://crontab.guru/')}>crontab.guru</SiteLink>.
                    Siden vi har laget tolkingen selv, er syntaksen litt begrenset.
                    De tre feltene vi støtter, er <i>dag i måneden</i>, <i>måned</i> og <i>ukedag</i>.
                </p>

                <p>
                    Brukeren vil få den billigste prisen der brukeren oppfyller alle kravene under.
                    Det vil si at dersom flere prisregler passer, får brukeren den billigste.
                </p>

            </div>

            <SimpleTable
                header={[
                    'Beskrivelse',
                    'Pris',
                    'Gyldig fra',
                    'Andel i Omega',
                    'Cron-intervall',
                    'Endre',
                    'Slett'
                ]}
                body={data.product.CabinProductPrice.map(priceObj => [
                    priceObj.description,
                    displayAmount(priceObj.price),
                    displayDate(priceObj.PricePeriod.validFrom, false),
                    priceObj.memberShare.toString(),
                    priceObj.cronInterval ?? '',
                    isUnreleased(priceObj, data.pricePeriods) &&
                        <Form.Allowed key={priceObj.id} submitter={UpdateCabinProductPriceSubmitter}>
                            <PopUp popUpKey={`UpdateCabinProductPrice${priceObj.id}`} showButtonContent="Endre">
                                <Form.Form
                                    submitter={Submitter.bind(UpdateCabinProductPriceSubmitter, {
                                        params: { cabinProductPriceId: priceObj.id },
                                    })}
                                    props={{ productType: data.product.type }}
                                    defaultValues={{
                                        description: priceObj.description,
                                        price: priceObj.price / 100,
                                        cronInterval: priceObj.cronInterval,
                                        memberShare: priceObj.memberShare,
                                    }}
                                    submitText="Endre pris"
                                    refreshOnSuccess
                                    closePopUpOnSuccess={`UpdateCabinProductPrice${priceObj.id}`}
                                />
                            </PopUp>
                        </Form.Allowed>,
                    isUnreleased(priceObj, data.pricePeriods) &&
                        <Form.Form
                            key={priceObj.id}
                            submitter={Submitter.bind(DestroyCabinProductPriceSubmitter, {
                                params: { cabinProductPriceId: priceObj.id },
                            })}
                            submitText="Slett"
                            submitColor="error"
                            refreshOnSuccess
                            confirmation={{
                                confirm: true,
                                text: 'Er du sikker på at du vil slette denne prisen?'
                            }}
                        />,
                ])}
            />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }

function isUnreleased(price: CabinProductPrice, unreleasedPeriods: PricePeriod[]) {
    return unreleasedPeriods.some(period => period.id === price.pricePeriodId)
}
