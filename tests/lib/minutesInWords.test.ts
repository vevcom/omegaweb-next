import { minutesInWords } from '@/lib/dates/minutesInWords'
import { expect, test } from '@jest/globals'

test.each([
    [10, '10 minutter'],
    [60, '1 time'],
    [90, '90 minutter'],
    [3 * 60, '3 timer'],
    [24 * 60, '24 timer'],
])('%d minutes are written "%s"', (minutes, words) => {
    expect(minutesInWords(minutes)).toBe(words)
})
