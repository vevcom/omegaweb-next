import { apiHandler } from '@/api/apiHandler'
import { versionsOperations } from '@/services/versions/operations'

/** The version this pod runs, which the worker asks for before it announces a release. */
export const GET = apiHandler({
    serviceOperation: versionsOperations.readCurrent,
})
