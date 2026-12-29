import { texts } from './texts'
import Card from '@/components/UI/Card'
import ButtonLink from '@/components/UI/ButtonLink'
import PickedText from '@/components/UI/PickedText'
import LedgerTransactionRow from '@/components/Ledger/Transactions/LedgerTransactionRow'
import LedgerTransactionTable from '@/components/Ledger/Transactions/LedgerTransactionTable'
import { texts as transactionTexts } from '@/components/Ledger/Transactions/texts'
import { componentWithSkeleton } from '@/app/componentWithSkeleton'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowRight } from '@fortawesome/free-solid-svg-icons'
import type { AppHref } from '@/lib/sites/href'
import type { ExpandedLedgerTransaction } from '@/services/ledger/transactions/types'

/** How many of an account's latest transactions the card shows, which is what its page reads. */
export const transactionSummarySize = 5

type Known = {
    accountId: number,
    transactionsHref?: AppHref,
}

type Read = {
    transactions: ExpandedLedgerTransaction[],
}

/** While it loads, the card is as it is for an account with a full summary of transactions. */
export const LedgerAccountTransactionSummary = componentWithSkeleton<Known, Read>(
    ({ accountId, transactionsHref, loaded, Skeleton, transactions }) => (
        <Card>
            <h2 className="text-base-content"><PickedText>{texts.transactions}</PickedText></h2>
            {loaded && transactions.length === 0 ? (
                <p className="text-base-content"><PickedText>{transactionTexts.noTransactions}</PickedText></p>
            ) : (
                <div className="overflow-x-auto">
                    <LedgerTransactionTable>
                        {loaded ? transactions.map(transaction => (
                            <LedgerTransactionRow key={transaction.id} accountId={accountId} transaction={transaction} />
                        )) : Array.from({ length: transactionSummarySize }, (_, row) => (
                            <tr key={row}>
                                <td colSpan={5}><Skeleton className="h-lh w-full" /></td>
                            </tr>
                        ))}
                    </LedgerTransactionTable>
                </div>
            )}
            {transactionsHref && (
                <ButtonLink href={transactionsHref} className="inline-flex items-center gap-2">
                    <PickedText>{texts.seeAllTransactions}</PickedText> <FontAwesomeIcon icon={faArrowRight} />
                </ButtonLink>
            )}
        </Card>
    )
)
