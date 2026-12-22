import { mailTraversalParamsFieldSchemas } from './schemas'
import { defineSubContract } from '@/services/serviceContract'

/**
 * How mail reaches one node of the flow and where it goes on from it. The service of each type of
 * node implements it, with its authorizer for reading the node.
 */
export const mailTraversalContract = defineSubContract('mailTraversal', {
    read: { params: mailTraversalParamsFieldSchemas.pick({ id: true, markOwnedByUserId: true }) },
})
