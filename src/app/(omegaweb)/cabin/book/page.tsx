import StateWrapper from './StateWrapper'
import ConnectCabinToLedgerForm from './ConnectCabinToLedgerForm'
import { cabinBookingClientCapabilities } from '@/capabilities/cabin/booking/clientCapabilities'
import SpecialCmsParagraph from '@/app/_components/Cms/CmsParagraph/SpecialCmsParagraph'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { default as DateComponent } from '@/components/Date/Date'
import { cabinBookingServerCapabilities } from '@/capabilities/cabin/booking/serverCapabilities'
import { cabinProductServerCapabilities } from '@/capabilities/cabin/product/serverCapabilities'
import { cabinPricePeriodServerCapabilities } from '@/capabilities/cabin/pricePeriod/serverCapabilities'
import { cabinReleasePeriodServerCapabilities } from '@/capabilities/cabin/releasePeriod/serverCapabilities'
import { ledgerAccountServerCapabilities } from '@/capabilities/ledger/accounts/serverCapabilities'
import { stripeCustomerServerCapabilities } from '@/capabilities/stripeCustomers/serverCapabilities'
import { displayDate } from '@/lib/dates/displayDate'
import { cabinBookingCapabilities } from '@/capabilities/cabin/booking/capabilities'
import { runCapability } from '@/auth/authorizer/capabilities'
import { cabinRoutes } from '@/app/(omegaweb)/cabin/routes'
import { serverPage, withFallback } from '@/app/ServerPage'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { ReleasePeriod } from '@/prisma-generated-pn-types'

function findCurrentReleasePeriod(releasePeriods: ReleasePeriod[]) {
    const filtered = releasePeriods.filter(releasePeriod => {
        const now = new Date()
        return releasePeriod.releaseTime < now && now < releasePeriod.releaseUntil
    })

    if (filtered.length === 0) return new Date()
    return filtered[0].releaseUntil
}

function findNextReleasePeriod(releasePeriods: ReleasePeriod[]) {
    const filtered = releasePeriods.filter(releasePeriod => {
        const now = new Date()
        return now < releasePeriod.releaseTime
    })

    if (filtered.length === 0) return null
    return filtered[0]
}

const { page, generateMetadata } = serverPage({
    route: cabinRoutes.book,
    operation: async ({ session }) => {
        const [cabinAvailability, releasePeriods, pricePeriods, cabinProducts] = await Promise.all([
            cabinBookingServerCapabilities.readAvailability({}),
            cabinReleasePeriodServerCapabilities.readMany({}),
            cabinPricePeriodServerCapabilities.readPublicPeriods({}),
            cabinProductServerCapabilities.readActive({}),
        ])
        // What paying for the booking out of pocket would take: the visitor's balance, and a
        // Stripe customer session for saved payment methods.
        let cabinBookingBalance: number | undefined
        let cabinBookingCustomerSessionSecret: string | undefined

        if (session.user) {
            cabinBookingBalance = (await ledgerAccountServerCapabilities.calculateBalance({
                params: { userId: session.user.id },
            })).amount

            const customerSession = await withFallback(
                stripeCustomerServerCapabilities.createSession({ params: { userId: session.user.id } }),
                null
            )
            cabinBookingCustomerSessionSecret = customerSession?.customerSessionClientSecret
        }

        // The account the bookings are paid into, and the accounts it may be changed to, feed the
        // settings of a cabin admin, so they are loaded for no one else. Each falls back rather
        // than taking the booking page down.
        const administers = runCapability(session, {
            capability: cabinBookingCapabilities.readLedgerAccount,
        }).authorized
        const [cabinLedgerAccount, ledgerAccounts] = administers
            ? await Promise.all([
                withFallback(cabinBookingServerCapabilities.readLedgerAccount({}), null),
                withFallback(ledgerAccountServerCapabilities.readAccessible({
                    params: { includeGroupAccounts: true, includeUserAccounts: false },
                }), []),
            ])
            : [null, []]

        return {
            cabinAvailability,
            releasePeriods,
            pricePeriods,
            cabinProducts,
            cabinBookingBalance,
            cabinBookingCustomerSessionSecret,
            cabinLedgerAccount,
            ledgerAccounts,
        }
    },
    metadata: () => ({ title: 'Hyttebooking' }),
    render: ({ data }) => {
        const releaseUntil = findCurrentReleasePeriod(data.releasePeriods)
        const nextReleasePeriod = findNextReleasePeriod(data.releasePeriods)

        return <PageWrapper
            headerItem={
                <ConnectCabinToLedgerForm ledgerAccount={data.cabinLedgerAccount} ledgerAccounts={data.ledgerAccounts} />
            }
        >
            {nextReleasePeriod &&
                <p>
                    Neste slipptid er <DateComponent date={nextReleasePeriod.releaseTime} />,
                    da slippes bookinger fram til <DateComponent date={nextReleasePeriod.releaseUntil} />
                </p>
            }
            {data.pricePeriods.length > 1 &&
                <p>
                    Nye priser fra: {
                        data.pricePeriods.slice(1).map(period => displayDate(period.validFrom, false)).join(', ')
                    }
                </p>
            }
            <StateWrapper
                cabinAvailability={data.cabinAvailability}
                releaseUntil={releaseUntil}
                cabinProducts={data.cabinProducts}
                pricePeriods={data.pricePeriods}
                availableBalance={data.cabinBookingBalance}
                customerSessionClientSecret={data.cabinBookingCustomerSessionSecret}
            />

            <SpecialCmsParagraph
                special="CABIN_CONTRACT"
                readSpecialCmsParagraph={cabinBookingServerCapabilities.cmsParagraphs.read}
                capability={ClientCapabilities.under(
                    ClientCapabilities.under(cabinBookingClientCapabilities, 'cmsParagraphs'),
                    'updateContent',
                )}
            />
        </PageWrapper>
    },
})

export default page
export { generateMetadata }
