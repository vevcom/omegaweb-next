import { readFileSync } from 'fs'

/**
 * The id of the Next build that runs, the same in every process of it. Outside production it is `development`, since
 * what an earlier build left in `.next` is not what `next dev` runs.
 */
export function buildId() {
    return process.env.NODE_ENV === 'production' ? readFileSync('.next/BUILD_ID', 'utf8').trim() : 'development'
}
