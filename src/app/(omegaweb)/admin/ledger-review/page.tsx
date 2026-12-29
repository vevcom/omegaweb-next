import { texts } from './texts'
import ResolveManualReviewForm from './ResolveManualReviewForm'
import { manualReviewServerCapabilities } from '@/capabilities/ledger/transactions/manualReviews/serverCapabilities'
import { authorizeAdminPage } from '@/app/(omegaweb)/admin/authorizeAdminPage'
import { displayAmount } from '@/lib/currency/convert'
import Date from '@/components/Date/Date'
import PickedText from '@/components/UI/PickedText'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ session }: PageOperationArgs) => {
        await authorizeAdminPage('ledger-review', session)
        return manualReviewServerCapabilities.readOpen({})
    },
    metadata: () => ({ title: texts.needsFollowUp }),
    render: ({ data: reviews }) => (
        <div className="p-[1em]">
            <h1>Saker som trenger oppfølging</h1>
            <p>
                <PickedText>{texts.explanation}</PickedText>
            </p>
            {reviews.length === 0 ? <p><PickedText>{texts.noCases}</PickedText></p> : (
                <table className="ohma-table">
                    <thead>
                        <tr>
                            <th><PickedText>{texts.date}</PickedText></th>
                            <th><PickedText>{texts.problem}</PickedText></th>
                            <th><PickedText>{texts.transaction}</PickedText></th>
                            <th><PickedText>{texts.payment}</PickedText></th>
                            <th><PickedText>{texts.amount}</PickedText></th>
                            <th><PickedText>{texts.resolution}</PickedText></th>
                        </tr>
                    </thead>
                    <tbody>
                        {reviews.map(({ transaction, payment, ...review }) => {
                            const amount = payment?.funds ?? transaction?.ledgerEntries
                                .filter(entry => entry.funds > 0)
                                .reduce((sum, entry) => sum + entry.funds, 0) ?? 0
                            // A review about a payment alone lists the transactions the payment was for.
                            const transactions = transaction
                                ? `${transaction.id} (${transaction.purpose}, ${transaction.state})`
                                : payment?.ledgerTransactions.map(({ id }) => id).join(', ')

                            return (
                                <tr key={review.id}>
                                    <td><Date date={review.createdAt} /></td>
                                    <td>{review.problemDescription}</td>
                                    <td>{transactions || '-'}</td>
                                    <td>{payment ? `${payment.id} (${payment.provider}, ${payment.state})` : '-'}</td>
                                    <td>{displayAmount(amount, false)}</td>
                                    <td><ResolveManualReviewForm reviewId={review.id} /></td>
                                </tr>
                            )
                        })}
                    </tbody>
                </table>
            )}
        </div>
    ),
})

export default page
export { generateMetadata }
