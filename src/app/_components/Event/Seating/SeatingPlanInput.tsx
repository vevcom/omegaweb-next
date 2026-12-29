'use client'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { texts as eventTexts } from '@/components/Event/texts'
import Button from '@/components/UI/Button'
import NumberInput from '@/components/UI/NumberInput'
import StatTile from '@/components/UI/StatTile'
import TextInput from '@/components/UI/TextInput'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { DEFAULT_SEATING_POINTS, NEARNESSES } from '@/services/events/seating/constants'
import {
    createSeatingPlan,
    displaySeats,
    firstEmptySeat,
    fulfilledWishes,
    locksAfterDraft,
    moveGuest,
    parseSeats,
    placesOf,
    reconcilePlan,
    resizeKeepingLocks,
    resizePlan,
    seatingSummary,
    sidesOf,
    swapGuests,
} from '@/services/events/seating/plan'
import { eventSeatingDataFieldSchemas } from '@/services/events/seating/schemas'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faLock, faLockOpen } from '@fortawesome/free-solid-svg-icons'
import { MotionConfig, motion } from 'framer-motion'
import { Fragment, useLayoutEffect, useState } from 'react'
import type { DragEvent } from 'react'
import type { LanguageText } from '@/lib/languages'
import type { Nearness, SeatPlace, SeatingPlan, SeatingPoints } from '@/services/events/seating/plan'
import type { SeatingBoard } from '@/services/events/seating/types'
import type { z } from 'zod'

const DEFAULT_SEATS_PER_TABLE = 8

const WISH_LABELS = [texts.firstWishFulfilled, texts.secondWishFulfilled, texts.thirdWishFulfilled]
const NEARNESS_LABELS: Record<Nearness, LanguageText> = {
    beside: texts.beside,
    across: texts.across,
    diagonal: texts.diagonal,
    table: texts.elsewhereAtTable,
}

const planSchema = eventSeatingDataFieldSchemas.shape.plan

/** The tables and who sits where, as the plan is saved. */
export type SeatingPlanValue = z.input<typeof planSchema>

/**
 * What the page shows of the board beside its form: whether the tables can be read, and whether the
 * plan differs from the one saved.
 */
export type SeatingBoardState = { seatsAreValid: boolean, planIsUnsaved: boolean }

/** The board's guests, wishes and saved plan, and where it tells the page its state. */
export type SeatingPlanProps = { board: SeatingBoard, onState: (state: SeatingBoardState) => void }

/**
 * The board, where the guests are placed at tables, writing the tables and who sits where as one
 * value. What it shows besides belongs to the value it was shown for, and starts over when the form
 * holds another, such as after a discard.
 */
export function SeatingPlanInput({ field, board, onState }: {
    field: { value: unknown, set: (plan: SeatingPlanValue) => void },
} & SeatingPlanProps) {
    const pickText = usePickText()
    const { guests, wishes } = board
    const guestIds = guests.map(guest => guest.id)
    const value = hasShapeOf(planSchema, field.value) ? field.value : startingPlanOf(board)

    const [shown, setShown] = useState(() => shownFor(field.value, value))
    const view = shown.of === field.value ? shown : shownFor(field.value, value)
    if (shown.of !== field.value) setShown(view)
    const [dragged, setDragged] = useState<number | null>(null)
    const [points, setPoints] = useState(DEFAULT_SEATING_POINTS)

    // Registrations can change behind an open plan, which must not throw away the work on it.
    const { seats } = value
    const plan = planOf(value, guestIds, view.unseated)
    const locked = value.placements.flatMap(({ registrationId, locked: isLocked }) => (
        isLocked && !plan.unseated.includes(registrationId) && guestIds.includes(registrationId) ? [registrationId] : []
    ))
    const { selected } = view

    const summary = seatingSummary(plan, guests, wishes)
    const nameOf = (id: number) => guests.find(guest => guest.id === id)?.name ?? pickText(eventTexts.unknown)
    const places = seats.reduce((sum, count) => sum + count, 0)
    const selectedGuest = guests.find(guest => guest.id === selected)
    const wishNames = selectedGuest && (wishes[selectedGuest.id] ?? []).map(nameOf).join(', ')
    const tableIsFull = (index: number) => firstEmptySeat(plan, index) === null
    // An unreadable text leaves the tables as they were, which must not be saved or drafted from as if it said so.
    const seatsAreValid = parseSeats(view.seatsText) !== null
    const planIsUnsaved = differsFromSaved(board, seats, placementsOf(plan, locked))

    useLayoutEffect(() => {
        onState({ seatsAreValid, planIsUnsaved })
    }, [onState, seatsAreValid, planIsUnsaved])

    const write = (next: SeatingPlan, nextLocked: number[], changes: Partial<Shown> = {}, nextSeats = seats) => {
        const written = { seats: nextSeats, placements: placementsOf(next, nextLocked) }
        setShown({ ...view, lockedWithoutSeat: [], ...changes, of: written, unseated: next.unseated })
        field.set(written)
    }

    const changeSeats = (text: string) => {
        const parsed = parseSeats(text)
        if (!parsed) {
            setShown({ ...view, seatsText: text })
            return
        }
        const resized = resizeKeepingLocks(plan, parsed, locked, view.lockedWithoutSeat)
        write(resized.plan, locked, { seatsText: text, lockedWithoutSeat: resized.lockedWithoutSeat }, parsed)
    }

    const draft = () => {
        const placesNow = placesOf(plan)
        const lockedPlaces = Object.fromEntries(locked.flatMap(id => {
            const place = placesNow.get(id)
            return place ? [[id, place]] : []
        }))
        const drafts = view.drafts + 1
        const drafted = createSeatingPlan({ guests, wishes, seats, locked: lockedPlaces, seed: drafts, points })
        const locks = locksAfterDraft(drafted, locked, view.lockedWithoutSeat)
        write(drafted, locks.locked, { drafts, selected: null, lockedWithoutSeat: locks.lockedWithoutSeat })
    }

    // What was placed by hand stays put when a new draft is made.
    const moveTo = (guestId: number, place: SeatPlace | null) => {
        const there = place === null ? null : plan.tables[place.table][place.seat]
        const moved = moveGuest(plan, guestId, place)
        const involved = there === null ? [guestId] : [guestId, there]
        write(moved, [
            ...locked.filter(id => !involved.includes(id)),
            ...involved.filter(id => !moved.unseated.includes(id)),
        ], { selected: null })
    }

    const moveToTable = (guestId: number, tableIndex: number | null) => {
        const place = tableIndex === null ? null : firstEmptySeat(plan, tableIndex)
        if (tableIndex === null || place) moveTo(guestId, place)
    }

    const swapWith = (guestId: number) => {
        if (dragged === null || dragged === guestId) return
        const swapped = swapGuests(plan, dragged, guestId)
        const seated = [dragged, guestId].filter(id => !swapped.unseated.includes(id))
        write(swapped, [...locked.filter(id => id !== dragged && id !== guestId), ...seated])
    }

    const select = (guestId: number | null) => setShown({ ...view, selected: guestId })

    const dropZone = (tableIndex: number | null) => ({
        onDragOver: (event: DragEvent) => event.preventDefault(),
        onDrop: () => {
            if (dragged !== null) moveToTable(dragged, tableIndex)
        },
    })

    const renderGuest = (guestId: number, seated: boolean) => {
        const wishCount = wishes[guestId]?.length ?? 0
        const fulfilled = fulfilledWishes(guestId, plan, wishes).length
        const isSelected = guestId === selected
        const isWished = selected !== null && wishes[selected]?.includes(guestId)
        const isLocked = locked.includes(guestId)
        const committees = guests.find(guest => guest.id === guestId)?.committees ?? []
        return <motion.li
            key={guestId}
            layout="position"
            layoutId={`seating-guest-${guestId}`}
            className="list-none"
        >
            <div
                draggable
                onDragStart={() => setDragged(guestId)}
                onDragEnd={() => setDragged(null)}
                onDragOver={event => event.preventDefault()}
                onDrop={event => {
                    if (dragged === null || dragged === guestId) return
                    event.stopPropagation()
                    swapWith(guestId)
                }}
                className={`
                    flex items-center gap-1 pr-1 rounded-inner cursor-grab
                    ${isSelected ? 'bg-primary text-primary-content' : 'hover:bg-base-300'}
                    ${isWished ? 'outline-2 outline-warning' : ''}
                `}
            >
                <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => select(isSelected ? null : guestId)}
                    title={committees.join(', ') || undefined}
                    className="
                        flex-1 min-w-0 px-2 py-1 border-none bg-transparent text-inherit text-s text-left truncate
                        cursor-pointer
                    "
                >
                    {nameOf(guestId)}
                </button>
                {seated && <>
                    <span
                        title={pickText(texts.wishesFulfilled)}
                        className={`
                            text-s
                            ${fulfilled === 0 && wishCount > 0 ? 'text-error font-bold' : ''}
                            ${isSelected ? '' : 'text-base-content/80'}
                        `}
                    >
                        {fulfilled}/{wishCount}
                    </span>
                    <button
                        type="button"
                        aria-pressed={isLocked}
                        aria-label={pickText((isLocked ? texts.unlockGuest : texts.lockGuest)(nameOf(guestId)))}
                        title={pickText(isLocked ? texts.keepsPlace : texts.lockToPlace)}
                        onClick={() => write(plan, isLocked
                            ? locked.filter(id => id !== guestId)
                            : [...locked, guestId])}
                        className={`
                            p-1 border-none bg-transparent text-inherit text-s cursor-pointer
                            ${isLocked ? '' : 'opacity-30'}
                        `}
                    >
                        <FontAwesomeIcon icon={isLocked ? faLock : faLockOpen} />
                    </button>
                </>}
            </div>
        </motion.li>
    }

    const moveHereButton = (tableIndex: number | null) => selected !== null && <Button
        type="button"
        variant="text"
        disabled={tableIndex !== null && tableIsFull(tableIndex)}
        onClick={() => moveToTable(selected, tableIndex)}
    >
        {texts.moveHere}
    </Button>

    const renderSeat = (tableIndex: number, seat: number) => {
        const guestId = plan.tables[tableIndex][seat]
        if (guestId !== null) return renderGuest(guestId, true)
        const place = { table: tableIndex, seat }
        return <li
            key={`empty-${seat}`}
            className="list-none"
            onDragOver={event => event.preventDefault()}
            onDrop={event => {
                if (dragged === null) return
                event.stopPropagation()
                moveTo(dragged, place)
            }}
        >
            <button
                type="button"
                disabled={selected === null}
                onClick={() => {
                    if (selected !== null) moveTo(selected, place)
                }}
                aria-label={pickText(texts.freePlace(seat + 1))}
                className="
                    w-full px-2 py-1 border border-dashed border-base-300 rounded-inner bg-transparent text-s
                    text-base-content/80
                    enabled:cursor-pointer
                    enabled:hover:bg-base-300
                "
            >
                {pickText(eventTexts.free)}
            </button>
        </li>
    }

    return <MotionConfig reducedMotion="user">
        <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-end gap-3">
                <TextInput
                    label={texts.tablesAndPlaces}
                    value={view.seatsText}
                    onChange={event => changeSeats(event.target.value)}
                    className="w-56!"
                />
                <Button type="button" onClick={draft} disabled={!seatsAreValid} className="m-0!">
                    {plan.tables.flat().length === 0 ? texts.makeDraft : texts.makeNewDraft}
                </Button>
                <span className="pb-2 text-s text-base-content/80">
                    {pickText(texts.guestsAndPlaces(guests.length, places))}
                </span>
            </div>
            {!seatsAreValid && <p className="m-0 text-s text-error">
                {pickText(texts.writeTablesLike)}
            </p>}
            <PointsEditor points={points} onChange={setPoints} />

            {plan.tables.flat().length > 0 && <div className="
                grid grid-cols-3 gap-2
                max-mobile:grid-cols-1
            ">
                <StatTile
                    label={texts.gotAWish}
                    value={pickText(eventTexts.countOf(summary.gotAWish, summary.wishing))}
                />
                <StatTile
                    label={texts.gotAllWishes}
                    value={pickText(eventTexts.countOf(summary.gotAllWishes, summary.wishing))}
                />
                <StatTile
                    label={texts.committeesTogether}
                    value={pickText(eventTexts.countOf(summary.committeesTogether, summary.committees))}
                />
            </div>}

            <p aria-live="polite" className="m-0 min-h-6 text-s">
                {pickText(selectedGuest
                    ? texts.guestWishedFor(selectedGuest.name, wishNames ?? '')
                    : texts.selectSomeone)}
            </p>

            <section {...dropZone(null)} className="p-3 rounded-inner bg-base-200">
                <div className="flex justify-between gap-2 mb-1">
                    <h3 className="m-0 text-m">{pickText(texts.withoutTable(plan.unseated.length))}</h3>
                    {moveHereButton(null)}
                </div>
                <ul className="
                    grid grid-cols-3 gap-x-2 m-0 p-0
                    max-mobile:grid-cols-2
                ">
                    {plan.unseated.map(guestId => renderGuest(guestId, false))}
                </ul>
            </section>

            <div className="
                grid grid-cols-2 gap-2
                max-mobile:grid-cols-1
            ">
                {plan.tables.map((table, index) => <section
                    key={index}
                    {...dropZone(index)}
                    className="min-w-0 p-3 rounded-inner bg-base-200"
                >
                    <div className="flex justify-between gap-2 mb-1">
                        <h3 className="m-0 text-m">{pickText(texts.table(index + 1))}</h3>
                        {moveHereButton(index) || <span className="text-s text-base-content/80">
                            {table.filter(guestId => guestId !== null).length}/{seats[index]}
                        </span>}
                    </div>
                    <div className="overflow-x-auto">
                        <div className="flex flex-col gap-1 w-max">
                            {sidesOf(table.length).map((side, sideIndex) => <Fragment key={sideIndex}>
                                {sideIndex === 1 && <div aria-hidden className="h-2 rounded-inner bg-base-300" />}
                                <ul
                                    aria-label={pickText(texts.tableSide(sideIndex + 1))}
                                    className="grid grid-flow-col auto-cols-[8rem] gap-1 m-0 p-0"
                                >
                                    {side.map(seat => renderSeat(index, seat))}
                                </ul>
                            </Fragment>)}
                        </div>
                    </div>
                </section>)}
            </div>
        </div>
    </MotionConfig>
}

/**
 * What the board's form starts from: the tables saved, or enough tables of eight for every guest
 * before any are, and who sits where among those registered now.
 */
export function startingPlanOf(board: SeatingBoard): SeatingPlanValue {
    const seats = board.seats.length > 0
        ? board.seats
        : Array<number>(Math.max(1, Math.ceil(board.guests.length / DEFAULT_SEATS_PER_TABLE))).fill(DEFAULT_SEATS_PER_TABLE)
    const guestIds = board.guests.map(guest => guest.id)
    return { seats, placements: placementsOf(reconcilePlan(resizePlan(board.plan, seats), guestIds), board.locked) }
}

/** Whether the tables and who sits where differ from the plan saved, which must be saved before it is published. */
function differsFromSaved(board: SeatingBoard, seats: number[], placements: SeatingPlanValue['placements']) {
    const guestIds = board.guests.map(guest => guest.id)
    return JSON.stringify([seats, placements]) !== JSON.stringify([
        board.seats,
        placementsOf(reconcilePlan(board.plan, guestIds), board.locked),
    ])
}

/** What the board shows besides the plan, which belongs to the value it was shown for. */
type Shown = {
    of: unknown,
    seatsText: string,
    /** Those without a table in the order they were left there, which the value does not hold. */
    unseated: number[],
    selected: number | null,
    drafts: number,
    /** Locks of those the tables changed out of their seat, which a draft gives back and a move, a swap or a lock drops. */
    lockedWithoutSeat: number[],
}

function shownFor(of: unknown, value: SeatingPlanValue): Shown {
    return { of, seatsText: displaySeats(value.seats), unseated: [], selected: null, drafts: 0, lockedWithoutSeat: [] }
}

/** Who sits where by the value, among those registered now, and the others without a table, in the order given first. */
function planOf(value: SeatingPlanValue, guestIds: number[], unseatedOrder: number[]): SeatingPlan {
    const present = new Set(guestIds)
    const tables = value.seats.map(count => Array<number | null>(count).fill(null))
    value.placements.forEach(({ registrationId, table, seat }) => {
        if (present.has(registrationId) && tables.at(table)?.[seat] === null) tables[table][seat] = registrationId
    })
    const seated = new Set(tables.flat())
    const unseated = guestIds.filter(id => !seated.has(id))
    const ordered = unseatedOrder.filter(id => unseated.includes(id))
    return { tables, unseated: [...ordered, ...unseated.filter(id => !ordered.includes(id))] }
}

/** Sorted, so a plan saved and read back compares equal to what was saved. */
function placementsOf(plan: SeatingPlan, locked: number[]) {
    return plan.tables
        .flatMap((members, table) => members.flatMap((registrationId, seat) => (registrationId === null ? [] : [{
            registrationId,
            table,
            seat,
            locked: locked.includes(registrationId),
        }])))
        .sort((first, second) => first.registrationId - second.registrationId)
}

/** The points a draft tries to get the most of, so the organizers can weigh wishes against committees. */
function PointsEditor({ points, onChange }: { points: SeatingPoints, onChange: (points: SeatingPoints) => void }) {
    const pickText = usePickText()
    const field = (
        key: string,
        label: LanguageText,
        value: number,
        change: (value: number) => SeatingPoints,
    ) => <NumberInput
        key={key}
        label={label}
        value={value}
        min={0}
        onChange={event => onChange(change(Math.max(0, Number(event.target.value) || 0)))}
        className="w-48!"
    />
    return <details className="text-s">
        <summary className="cursor-pointer">{pickText(texts.weighting)}</summary>
        <p className="m-0 mt-1 text-base-content/80">
            {pickText(texts.weightingExplained)}
        </p>
        <p className="m-0 mt-2 font-bold">{pickText(texts.pointsForWishes)}</p>
        <div className="flex flex-wrap items-end gap-2">
            {points.wishes.map((value, rank) => field(
                `wish-${rank}`,
                WISH_LABELS[rank],
                value,
                changed => ({ ...points, wishes: points.wishes.map((old, index) => (index === rank ? changed : old)) }),
            ))}
            {field('mutual', texts.mutualWish, points.mutual, mutual => ({ ...points, mutual }))}
        </div>
        <p className="m-0 mt-2 font-bold">{pickText(texts.pointsByNearness)}</p>
        <div className="flex flex-wrap items-end gap-2">
            {NEARNESSES.map(nearness => field(
                nearness,
                NEARNESS_LABELS[nearness],
                points.nearness[nearness],
                changed => ({ ...points, nearness: { ...points.nearness, [nearness]: changed } }),
            ))}
        </div>
        <p className="m-0 mt-2 font-bold">{pickText(texts.deductions)}</p>
        <div className="flex flex-wrap items-end gap-2">
            {field(
                'committeeSplit',
                texts.committeeSplit,
                points.committeeSplit,
                committeeSplit => ({ ...points, committeeSplit }),
            )}
            {field('emptySeat', texts.emptyPlaces, points.emptySeat, emptySeat => ({ ...points, emptySeat }))}
            <Button type="button" onClick={() => onChange(DEFAULT_SEATING_POINTS)} className="m-0!">
                {texts.reset}
            </Button>
        </div>
    </details>
}
