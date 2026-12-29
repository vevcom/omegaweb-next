import '@ow-server-only'
import { manualReviewContract } from './contract'
import { manualReviewProblemDescriptions } from './constants'
import { loggableError } from '@/prisma/errorCode'
import { prisma8Of } from '@/prisma/prisma8/bridge'
import { Smorekopp } from '@/services/error'
import { defineOperation } from '@/services/serviceOperation'
import logger from '@/lib/logger'

export const manualReviewOperations = {
    /**
     * Flags something for a human: logs "MANUAL ADMIN ACTION REQUIRED!" and records a
     * ManualTransactionReview. The description defaults to the problem's own, so callers only pass
     * one to add details, or to say what the review is about when it has no transaction or payment.
     * Never throws, since every caller is a best-effort path.
     */
    create: defineOperation(manualReviewContract.create, {
        read: false,
        operation: async ({ prisma, params }) => {
            const subject = `transaksjon ${params.transactionId ?? '-'}, betaling ${params.paymentId ?? '-'}`
            const problemDescription = params.problemDescription ?? manualReviewProblemDescriptions[params.problem]
            try {
                logger.error(
                    `MANUAL ADMIN ACTION REQUIRED! ${problemDescription} (${subject})`,
                    params.error && { error: loggableError(params.error) }
                )
                await prisma8Of(prisma).orm.public.ManualTransactionReview.create({
                    transactionId: params.transactionId,
                    paymentId: params.paymentId,
                    problem: params.problem,
                    problemDescription,
                })
            } catch (error) {
                logger.error(`MANUAL ADMIN ACTION REQUIRED! Could not record a manual review (${subject}).`, {
                    error: loggableError(error),
                })
            }
        },
    }),

    /**
     * Lists the OPEN reviews, newest first, with the transaction and payment each one is about.
     * Admin-only, across every account, not scoped to one the caller is a party to.
     */
    readOpen: defineOperation(manualReviewContract.readOpen, {
        read: true,
        operation: async ({ prisma }) => prisma8Of(prisma).orm.public.ManualTransactionReview
            .where({ state: 'OPEN' })
            .include('transaction', transaction => transaction
                .select('id', 'purpose', 'state')
                .include('ledgerEntries', entries => entries.select('funds')))
            .include('payment', payment => payment
                .select('id', 'provider', 'state', 'funds')
                .include('ledgerTransactions', transactions => transactions.select('id').orderBy(({ id }) => id.asc())))
            .orderBy(({ createdAt }) => createdAt.desc())
            .all(),
    }),

    /** Marks an open manual review resolved, with the admin's own account of how. */
    resolve: defineOperation(manualReviewContract.resolve, {
        read: false,
        operation: async ({ prisma, params, data }) => {
            // Guarded in the update itself, not a separate read then write - two admins
            // resolving the same review at once would otherwise both pass a plain read and the
            // second would silently overwrite the first's resolutionDescription.
            const { ManualTransactionReview } = prisma8Of(prisma).orm.public
            const count = await ManualTransactionReview
                .where({ id: params.reviewId, state: 'OPEN' })
                .updateAndCount({ state: 'RESOLVED', resolutionDescription: data.resolutionDescription })

            // Before the count is looked at, since a review that does not exist gives 0 too.
            const review = await ManualTransactionReview.whereUnique({ id: params.reviewId }).firstOrThrow()
            if (count === 0) throw new Smorekopp('BAD PARAMETERS', 'Denne saken er allerede løst.')
            return review
        },
    }),
} as const
