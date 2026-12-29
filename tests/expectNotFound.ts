import { expect } from '@jest/globals'

/** That each call is refused as NOT FOUND. One by one, since a refusal nothing waits for yet fails the test. */
export async function expectNotFound(...calls: (() => Promise<unknown>)[]) {
    for (const call of calls) await expect(call()).rejects.toMatchObject({ errorCode: 'NOT FOUND' })
}
