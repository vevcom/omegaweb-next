import { formatVevenUri } from '@/lib/urlEncoding'

const kindOfData: unique symbol = Symbol('kindOfData')

/** What a kind takes up in an address: one text for a `[param]`, or several with slashes between them for a `[...param]`. */
export type TextCount = 'one' | 'several'

/** What stands in the brackets of an address: how it is written from what a link is given, and what the page gets. */
export type AddressData<Of, Param, Texts extends TextCount = TextCount> = {
    /** Only the kinds below have it, so no part writes an address in a way of its own. */
    readonly [kindOfData]: Texts,
    /** What stands in the address, encoded. */
    encode(of: Of): string,
    /** From the texts between the slashes, decoded. Null for what is no such data, which is a page not found. */
    decode(texts: readonly string[]): Param | null,
}

/** A kind of data in an address, over fields of its own. `by` takes them from the fields of a model. */
export type Segment<Fields extends object, Param, Texts extends TextCount> = AddressData<Fields, Param, Texts> & {
    readonly fields: readonly (keyof Fields)[],
}

/**
 * The kinds of data in an address. The one place an address is encoded and decoded, so that a link and its page cannot
 * disagree. A page gets the value of a kind with one field, and an object of a kind with several.
 */
export const segments = {
    /** A whole number from 1, as the database gives out ids, written in one way only. */
    id: defineSegment({
        fields: ['id'],
        encode: ({ id }: { id: number }) => String(id),
        decode: text => {
            const id = decodeId(text)
            return id === null ? null : { id }
        },
    }),
    /** A name that finds one thing, such as a short name or a username. It may hold any character. */
    name: defineSegment({
        fields: ['name'],
        encode: ({ name }: { name: string }) => encodeURIComponent(name),
        decode: name => ({ name }),
    }),
    /** A name for whoever reads the address, and the id that finds the thing. The name comes back as it is spelled there. */
    nameAndId: defineSegment({
        fields: ['name', 'id'],
        encode: ({ name, id }: { name: string, id: number }) => formatVevenUri(name, id),
        decode: decodeNameAndId,
    }),
    personAndId: defineSegment({
        fields: ['firstname', 'lastname', 'id'],
        encode: ({ firstname, lastname, id }: { firstname: string, lastname: string, id: number }) => (
            formatVevenUri(`${firstname} ${lastname}`, id)
        ),
        decode: decodeNameAndId,
    }),
    year: defineSegment({
        fields: ['year'],
        encode: ({ year }: { year: number }) => String(year),
        decode: decodeYear,
    }),
    /** A year and a `nameAndId` under it, for a `[...param]`. */
    yearNameAndId: defineSegments({
        fields: ['year', 'name', 'id'],
        encode: ({ year, name, id }: { year: number, name: string, id: number }) => [String(year), formatVevenUri(name, id)],
        decode: ([yearText, nameAndIdText, ...rest]) => {
            if (yearText === undefined || nameAndIdText === undefined || rest.length > 0) return null
            const year = decodeYear(yearText)
            const nameAndId = decodeNameAndId(nameAndIdText)
            return year && nameAndId && { ...year, ...nameAndId }
        },
    }),
    /** Everything from here on, for a `[...param]`, or a `[[...param]]` where there may be nothing. */
    path: defineSegments({
        fields: ['path'],
        encode: ({ path }: { path: readonly string[] }) => path.map(encodeURIComponent),
        decode: path => ({ path: [...path] }),
    }),
}

/** A kind of one field that is one of the values given, and nothing else. */
export function oneOf<Field extends string, const Value extends string>(
    field: Field,
    values: readonly Value[],
): Segment<Record<Field, Value>, Value, 'one'> {
    return {
        [kindOfData]: 'one',
        fields: [field],
        encode: of => encodeURIComponent(of[field]),
        decode: ([text, ...rest]) => (rest.length > 0 ? null : values.find(value => value === text) ?? null),
    }
}

type SegmentDefinition<Fields extends object, Keys, Encoded, Text, Decoded> = {
    fields: Exclude<keyof Fields, Keys> extends never ? readonly (Keys & keyof Fields)[] : 'a field is left out',
    encode: (fields: Fields) => Encoded,
    decode: (text: Text) => Decoded | null,
}
type ParamOf<Fields, Decoded> = IsUnion<keyof Fields> extends true ? Decoded : Decoded[keyof Fields & keyof Decoded]
/** Whether a kind has several fields, by the names of them. */
export type IsUnion<Type, Whole = Type> = Type extends unknown ? ([Whole] extends [Type] ? false : true) : never

function defineSegment<Fields extends object, const Keys extends keyof Fields, Decoded extends object>(
    { fields, encode, decode }: SegmentDefinition<Fields, Keys, string, string, Decoded>,
): Segment<Fields, ParamOf<Fields, Decoded>, 'one'> {
    return segmentOf('one', {
        fields,
        encode: (of: Fields) => [encode(of)],
        decode: ([text, ...rest]) => (text === undefined || rest.length > 0 ? null : decode(text)),
    })
}

function defineSegments<Fields extends object, const Keys extends keyof Fields, Decoded extends object>(
    definition: SegmentDefinition<Fields, Keys, string[], readonly string[], Decoded>,
): Segment<Fields, ParamOf<Fields, Decoded>, 'several'> {
    return segmentOf('several', definition)
}

function segmentOf<Fields extends object, Keys extends keyof Fields, Decoded extends object, Texts extends TextCount>(
    texts: Texts,
    definition: SegmentDefinition<Fields, Keys, string[], readonly string[], Decoded>,
): Segment<Fields, ParamOf<Fields, Decoded>, Texts>
function segmentOf(
    texts: TextCount,
    { fields, encode, decode }: SegmentDefinition<object, string, string[], readonly string[], Record<string, unknown>>,
): Segment<object, unknown, TextCount> {
    return {
        [kindOfData]: texts,
        fields,
        encode: of => encode(of).join('/'),
        decode: inAddress => {
            const decoded = decode(inAddress)
            return decoded && fields.length === 1 ? decoded[fields[0]] : decoded
        },
    }
}

function decodeNameAndId(text: string): { name: string, id: number } | null {
    const lastDash = text.lastIndexOf('-')
    const id = decodeId(text.slice(lastDash + 1))
    return id === null ? null : { name: text.slice(0, Math.max(lastDash, 0)), id }
}

function decodeId(text: string): number | null {
    return /^[1-9]\d*$/.test(text) ? Number(text) : null
}

function decodeYear(text: string): { year: number } | null {
    return /^\d{4}$/.test(text) ? { year: Number(text) } : null
}
