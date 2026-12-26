/** A number of dots in words, as they stand inside a sentence. */
export function displayDots(value: number) {
    if (value === 0) return 'ingen prikker'
    return `${value} ${value === 1 ? 'prikk' : 'prikker'}`
}
