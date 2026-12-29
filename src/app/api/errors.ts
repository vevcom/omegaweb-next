import { defineErrors } from '@/lib/errors/defineErrors'

/** What a client of the API is told of a request that cannot be read, in English alone. */
export const apiErrors = defineErrors('api', {
    bodyIsNoForm: { kind: 'BAD DATA', text: { nb: 'The body is application/x-www-form-urlencoded' } },
    bodyIsNoJson: { kind: 'BAD DATA', text: { nb: 'The API only accepts valid json data.' } },
})
