import { originAndHostOf } from '@/lib/originAndHostOf'
import { afterEach, describe, expect, test } from '@jest/globals'

const NAME = 'TEST_ORIGIN_AND_HOST_URL'

afterEach(() => {
    Reflect.deleteProperty(process.env, NAME)
})

describe('the address an environment variable holds', () => {
    test('is told by its origin and its host, and is null where none is set', () => {
        expect(originAndHostOf(NAME)).toBeNull()
        process.env[NAME] = ''
        expect(originAndHostOf(NAME)).toBeNull()
        process.env[NAME] = 'http://Status.localhost:4031/'
        expect(originAndHostOf(NAME)).toEqual({ origin: 'http://status.localhost:4031', host: 'status.localhost' })
        process.env[NAME] = 'https://status.example.org'
        expect(originAndHostOf(NAME)).toEqual({ origin: 'https://status.example.org', host: 'status.example.org' })
    })

    test.each(['status.localhost:443', 'status.localhost', 'ftp://status.localhost'])('is refused as %s', value => {
        process.env[NAME] = value
        expect(() => originAndHostOf(NAME)).toThrow(`${NAME} is not a url`)
    })
})
