import { UpdateCabinProductPriceForm } from './UpdateCabinProductPriceForm'
import { CreateCabinProductPriceSubmitter } from '@/app/(omegaweb)/admin/cabin-product/CabinProductSubmitters'
import { Form } from '@/components/Form/Form'
import { AddHeaderItemPopUp } from '@/app/_components/HeaderItems/HeaderItemPopUp'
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
            headerItem={
                <Form.Allowed submitter={CreateCabinProductPriceSubmitter}>
                    <AddHeaderItemPopUp popUpKey="AddCabinProductPrice">
                        <UpdateCabinProductPriceForm
                            productId={data.product.id}
                            productType={data.product.type}
                            pricePeriods={data.pricePeriods}
                        />
                    </AddHeaderItemPopUp>
                </Form.Allowed>
            }
        >
            <div className="[&_p]:mt-[1rem]">
                <p>kanskje en måte å redigere på som en HeaderItem?</p>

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
                    'Cron-intervall'
                ]}
                body={data.product.CabinProductPrice.map(priceObj => [
                    priceObj.description,
                    displayAmount(priceObj.price),
                    displayDate(priceObj.PricePeriod.validFrom, false),
                    priceObj.memberShare.toString(),
                    priceObj.cronInterval ?? '',
                ])}
            />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
