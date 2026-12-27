'use client'
import CabinCalendar from './CabinCalendar'
import CabinPriceCalculator from './CabinPriceCalculator'
import SelectBedProducts from './SelectBedProduct'
import PayForReservation from './PayForReservation'
import BookAndPay, { bookAndPayPopUpKey } from './BookAndPay'
import { daysAreTaken } from './bookingCollision'
import { onWholeNumber } from './onWholeNumber'
import { priceBooking } from './priceBooking'
import { ReleaseReservationSubmitter } from './CabinBookingSubmitters'
import RadioLarge from '@/components/UI/RadioLarge'
import TextInput from '@/components/UI/TextInput'
import NumberInput from '@/components/UI/NumberInput'
import Checkbox from '@/components/UI/Checkbox'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import CountDown from '@/components/CountDown/CountDown'
import { useSession } from '@/auth/session/useSession'
import useAction from '@/hooks/capabilities/useAction'
import { readCabinBookingPaymentDeadlineAction } from '@/capabilities/cabin/booking/actions'
import { cabinBookingClientCapabilities } from '@/capabilities/cabin/booking/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { createActionError } from '@/services/actionError'
import { PopUpContext } from '@/contexts/PopUp'
import { useContext, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import type { CabinBookingReservation } from './BookAndPay'
import type { CabinProductExtended } from '@/services/cabin/product/types'
import type { BookingFiltered } from '@/services/cabin/booking/types'
import type { DateRange } from './CabinCalendar'
import type { BedAmounts } from './SelectBedProduct'
import type { BookingType, PricePeriod } from '@/prisma-generated-pn-types'
import type { ActionReturn } from '@/services/actionTypes'

/**
 * Where a reservation is kept across page refreshes (e.g. mid-Stripe-confirmation), including for
 * guest bookings which have no session to resume from. Never stores anything but this booking's
 * own id/secret/price - the secret is what proves ownership without a login. It is kept in
 * sessionStorage, which ends with the tab, under a key per user, so neither a later visitor of the
 * same browser nor another user logging in in the same tab gets the reservation or its secret.
 */
function reservationStorageKey(userId: number | null) {
    return `cabinBookingReservation:${userId ?? 'guest'}`
}

function readStoredReservation(storageKey: string): CabinBookingReservation | null {
    try {
        const raw = window.sessionStorage.getItem(storageKey)
        if (!raw) return null

        const stored = JSON.parse(raw) as CabinBookingReservation & { expiresAt: string }
        return { ...stored, expiresAt: new Date(stored.expiresAt) }
    } catch {
        return null
    }
}

/**
 * The stored reservation while it waits for payment, which the server decides, since it may have been paid for or
 * given up elsewhere. When the server gives no answer, it waits until the time it was stored with, and one the page
 * holds itself waits on, since it may be in the middle of its payment.
 */
async function readWaitingReservation(
    storageKey: string,
    held: HeldReservation[],
): Promise<CabinBookingReservation | null> {
    const stored = readStoredReservation(storageKey)
    if (!stored) return null

    const { bookingId, secret } = stored
    // Called as the action alone, since its authorizer's data, the booking's secret, is what was stored.
    const deadline = await readCabinBookingPaymentDeadlineAction({ params: { bookingId, secret } })
        .catch(() => createActionError('UNKNOWN ERROR'))
    // It may have been given up while the server was asked.
    if (readStoredReservation(storageKey)?.bookingId !== bookingId) return null
    if (deadline.success && deadline.data) return { ...stored, expiresAt: deadline.data }
    const isHeld = held.some(({ reservation }) => reservation?.bookingId === bookingId)
    if (!deadline.success && (isHeld || stored.expiresAt.getTime() > Date.now())) return stored

    clearStoredReservation(storageKey, bookingId)
    return null
}

function storeReservation(storageKey: string, reservation: CabinBookingReservation) {
    try {
        window.sessionStorage.setItem(storageKey, JSON.stringify(reservation))
    } catch {
        // Best-effort: if storage is unavailable the payment can still complete now, it just
        // won't be resumable after a refresh.
    }
}

/** Leaves another booking's reservation, which may have been stored since. */
function clearStoredReservation(storageKey: string, bookingId: number) {
    if (readStoredReservation(storageKey)?.bookingId !== bookingId) return
    try {
        window.sessionStorage.removeItem(storageKey)
    } catch {
        // Ignore.
    }
}

export default function StateWrapper(props: BookingProps) {
    const session = useSession()
    if (session.loading) return <>Laster inn...</>

    const user = session.session.user
    return user ? <UserBooking userId={user.id} {...props} /> : <GuestBooking {...props} />
}

function UserBooking({ userId, ...props }: BookingProps & { userId: number }) {
    const cabin = useAction(ClientCapabilities.bind(
        ClientCapabilities.under(cabinBookingClientCapabilities, 'createCabinBookingUserAttached'),
        { authorizerData: { userId } },
    ))
    const bed = useAction(ClientCapabilities.bind(
        ClientCapabilities.under(cabinBookingClientCapabilities, 'createBedBookingUserAttached'),
        { authorizerData: { userId } },
    ))
    return <Booking {...props} canBook={{ CABIN: cabin.authorized, BED: bed.authorized }}
        reserve={(bookingType, bookingProducts, { members, base }) => (bookingType === 'CABIN' ? cabin : bed).run({
            params: { userId, bookingProducts },
            data: { ...base, ...members },
        })} />
}

function GuestBooking(props: BookingProps) {
    const cabin = useAction(ClientCapabilities.under(cabinBookingClientCapabilities, 'createCabinBookingNoUser'))
    const bed = useAction(ClientCapabilities.under(cabinBookingClientCapabilities, 'createBedBookingNoUser'))
    return <Booking {...props} canBook={{ CABIN: cabin.authorized, BED: bed.authorized }}
        reserve={(bookingType, bookingProducts, { contact, base }) => (bookingType === 'CABIN' ? cabin : bed).run({
            params: { bookingProducts },
            data: { ...base, ...contact },
        })} />
}

function Booking({
    cabinAvailability,
    releaseUntil,
    cabinProducts,
    pricePeriods,
    availableBalance,
    customerSessionClientSecret,
    canBook,
    reserve,
}: BookingProps & {
    canBook: Record<'CABIN' | 'BED', boolean>,
    reserve: Reserve,
}) {
    const canBookCabin = canBook.CABIN
    const canBookBed = canBook.BED
    const cabinProduct = cabinProducts.find(product => product.type === 'CABIN')
    const bedProducts = useMemo(() => cabinProducts.filter(product => product.type === 'BED'), [cabinProducts])

    const [chosenBookingType, setBookingType] = useState<BookingType | null>(null)
    const bookingType = chosenBookingType ?? (canBookCabin ? 'CABIN' : 'BED')
    const [dateRange, setDateRange] = useState<DateRange>({})
    const [timesLetGo, setTimesLetGo] = useState(0)

    const selectedProducts = useMemo(() => {
        if (bookingType === 'BED') return bedProducts
        return cabinProduct ? [cabinProduct] : []
    }, [bookingType, cabinProduct, bedProducts])
    const [bedAmounts, setBedAmounts] = useState<BedAmounts>({})

    const [numberOfMembers, setNumberOfMembers] = useState(0)
    const [numberOfNonMembers, setNumberOfNonMembers] = useState(0)

    // Only editable for guest bookings. Logged in users are pre-filled and locked below.
    const [tenantNotes, setTenantNotes] = useState('')
    const [firstname, setFirstname] = useState('')
    const [lastname, setLastname] = useState('')
    const [email, setEmail] = useState('')
    const [mobile, setMobile] = useState('')

    // checked stays false until the effect below runs, so we don't briefly flash the booking
    // form before knowing (from sessionStorage, unavailable during SSR) whether a pending
    // reservation should be resumed instead.
    const [reservationState, setReservationState] = useState<{
        checked: boolean,
        reservation: CabinBookingReservation | null,
    }>({ checked: false, reservation: null })

    // The booking getReservation below made last and those asked for since, so a retried payment
    // submission (e.g. after a declined card) reuses it instead of creating a second, competing
    // booking. Keyed by a snapshot of the inputs it was created from, so changing
    // dates/products/etc. before retrying invalidates it rather than paying for the old,
    // no-longer-displayed booking.
    // A ref, held from before the server answers, since a press in a pop-up opened again may
    // come before that answer, or go on after it as the render it was made in left it.
    const held = useRef<HeldReservation[]>([])
    const [reservedStay, setReservedStay] = useState<ReservedStay | null>(null)
    const [booked, setBooked] = useState<BookedStay | null>(null)
    const [timesBooked, setTimesBooked] = useState(0)
    const popUps = useContext(PopUpContext)

    const session = useSession()
    const storageKey = session.loading ? null : reservationStorageKey(session.session.user?.id ?? null)

    // One reserved since the page was opened is paid for in the pop-up it was reserved in, which showing it as
    // waiting would take away.
    const showWaiting = useEffectEvent((waiting: CabinBookingReservation | null) => {
        setReservationState({ checked: true, reservation: held.current.length > 0 ? null : waiting })
        // One that waits no longer may be paid for in a pop-up still open, so its time must be out too.
        if (!waiting && reservedStay && hasRunOut(reservedStay)) setReservedStay(null)
    })

    useEffect(() => {
        if (!storageKey) return undefined
        let current = true
        void readWaitingReservation(storageKey, held.current).then(waiting => {
            if (current) showWaiting(waiting)
        })
        return () => {
            current = false
        }
        // The bookings are given anew at each refresh, such as the one after a payment.
    }, [storageKey, cabinAvailability])

    const blockingBookings = useMemo(
        () => (bookingType === 'BED' ? cabinAvailability.filter(booking => booking.type !== 'BED') : cabinAvailability),
        [bookingType, cabinAvailability]
    )

    const letGoOfDays = () => {
        setDateRange({})
        setTimesLetGo(times => times + 1)
    }

    // A refresh gives the reservation made of the days chosen as a booking over them too.
    const daysAreReserved = reservedStay?.dateRange === dateRange && reservedStay.bookingType === bookingType

    // Set while rendering, so a stay that is taken is never shown with a price. All of it is let go of, since
    // what is left of it is not a stay anyone chose.
    if (!daysAreReserved && daysAreTaken(dateRange, blockingBookings)) letGoOfDays()

    const productAmounts = useMemo(
        () => (bookingType === 'BED' ? bedProducts.map(product => bedAmounts[product.id] ?? 0) : [1]),
        [bookingType, bedProducts, bedAmounts]
    )

    const bookingProducts = selectedProducts
        .map((product, index) => ({ cabinProductId: product.id, quantity: productAmounts[index] }))
        .filter(product => product.quantity > 0)

    // What a press sends now, by value.
    const inputsKey = JSON.stringify([
        bookingProducts,
        dateRange,
        tenantNotes,
        session.loading || session.session.user
            ? { numberOfMembers, numberOfNonMembers }
            : { firstname, lastname, email, mobile },
    ])

    // Let go of while rendering too, since what is chosen and open by now decides it. Compared by value, since the
    // same days and beds chosen anew are paid for as well.
    if (booked) {
        setBooked(null)
        const daysAreBooked = isSameStay(dateRange, booked.dateRange)
        const bedsAreBooked = bedProducts.every(({ id }) => (bedAmounts[id] ?? 0) === (booked.bedAmounts[id] ?? 0))
        // Of the same days, only beds can be booked beside each other.
        const areOtherBeds = bookingType === 'BED' && booked.bookingType === 'BED' && !bedsAreBooked
        const anotherIsOpen = popUps?.keyOfCurrentNode === bookAndPayPopUpKey && (!daysAreBooked || areOtherBeds)
        if (!anotherIsOpen && !booked.otherPresses.includes(inputsKey)) {
            if (daysAreBooked) letGoOfDays()
            if (bedsAreBooked) setBedAmounts({})
            setTimesBooked(times => times + 1)
        }
    }

    const calendar = useMemo(() => (
        <CabinCalendar
            // The calendar holds the days chosen itself, so it is made anew to have none.
            key={`${bookingType}-${timesLetGo}`}
            startDate={new Date()}
            bookingUntil={releaseUntil}
            defaultDateRange={dateRange}
            intervalChangeCallback={setDateRange}
            bookings={blockingBookings}
        />
    ), [bookingType, timesLetGo, blockingBookings, releaseUntil, dateRange])

    const price = useMemo(() => priceBooking({
        pricePeriods,
        products: selectedProducts,
        productAmounts,
        startDate: dateRange.start,
        endDate: dateRange.end,
        numberOfMembers,
        numberOfNonMembers,
    }), [selectedProducts, productAmounts, dateRange, numberOfMembers, numberOfNonMembers, pricePeriods])

    if (session.loading || !reservationState.checked || !storageKey) {
        return <>Laster inn...</>
    }

    if (!canBookCabin && !canBookBed) {
        return <>Du kan ikke booke hytta.</>
    }

    const { reservation } = reservationState

    const canChangeBookingType = canBookCabin && canBookBed

    const user = session.session.user

    const contactFirstname = user?.firstname ?? firstname
    const contactLastname = user?.lastname ?? lastname
    const contactEmail = user?.email ?? email
    const contactMobile = user?.mobile ?? mobile

    const startOver = (bookingId: number) => {
        clearStoredReservation(storageKey, bookingId)
        setReservationState({ checked: true, reservation: null })
    }

    const clearBooked = (bookingId: number) => {
        // The same beds and nights chosen again are another booking. One reserved since still waits.
        held.current = held.current.filter(other => other.reservation?.bookingId !== bookingId)
        clearStoredReservation(storageKey, bookingId)
        // This is called as it was when the booking was sent, so `dateRange`, `bedAmounts` and `inputsKey` are what was
        // booked. Another press that sent the same would pay for it once more.
        const otherPresses = held.current.map(other => other.inputsKey).filter(key => key !== inputsKey)
        setBooked({ bookingType, dateRange, bedAmounts, otherPresses })
    }

    // The days as they are at the press, which are another object when the same ones were chosen anew.
    const setStayReservedBy = (press: HeldReservation) => {
        if (press.reservation && held.current.includes(press)) {
            setReservedStay({ reservation: press.reservation, bookingType, dateRange })
        }
    }

    // Reserves the booking (first step of the reserve-then-pay flow) right before payment is
    // submitted. cabinBookingOperations.createPayment (called next, inside
    // BookAndPay) never creates a booking itself - it only pays for one created
    // here. Caches the result so a retried payment submission (e.g. after a declined card)
    // reuses the same booking instead of creating a second one that competes for the same dates,
    // but only while the inputs it was created from - and the reservation itself - are still
    // current. Otherwise the displayed price could stop matching what's actually paid for.
    const getReservation = async (): Promise<ActionReturn<CabinBookingReservation>> => {
        if (!dateRange.start || !dateRange.end) {
            return createActionError('BAD PARAMETERS', 'Velg en periode.')
        }

        const baseData = {
            start: dateRange.start,
            end: dateRange.end,
            tenantNotes,
            // Only reachable once the required "acceptedTerms" checkbox below has actually been
            // checked - the browser's own HTML5 validation blocks submission otherwise, the same
            // way BookAndPay's "iUseThisWithCare" checkbox works.
            acceptedTerms: true,
        }

        const earlier = held.current.find(other => other.inputsKey === inputsKey && !hasRunOut(other))
        if (earlier) {
            const answer = await earlier.answer
            setStayReservedBy(earlier)
            return answer
        }

        const before = held.current
        const asked: HeldReservation = {
            inputsKey,
            answer: reserve(bookingType, bookingProducts, {
                base: baseData,
                members: { numberOfMembers, numberOfNonMembers },
                contact: { firstname, lastname, email, mobile },
            }).then(reservationOf, () => createActionError('UNKNOWN ERROR')),
            reservation: null,
        }
        held.current = [...before, asked]

        const answer = await asked.answer
        if (answer.success) asked.reservation = answer.data
        // Those before it may still be paid for, so the same pressed again is to be known as theirs.
        const letGo = answer.success ? before.filter(hasRunOut) : [asked]
        held.current = held.current.filter(other => !letGo.includes(other))
        setStayReservedBy(asked)
        return answer
    }

    if (reservation) {
        return <>
            <p>
                Du har en reservasjon som venter på betaling. Den utløper om{' '}
                <CountDown referenceDate={reservation.expiresAt} />.
            </p>
            <PayForReservation
                reservation={reservation}
                userId={user?.id}
                availableBalance={user ? availableBalance : undefined}
                customerSessionClientSecret={user ? customerSessionClientSecret : undefined}
            />
            <Form.Form
                submitter={Submitter.bind(ReleaseReservationSubmitter, {
                    params: { bookingId: reservation.bookingId, secret: reservation.secret },
                    authorizerData: {
                        booking: { userId: user?.id ?? null, secret: reservation.secret },
                        providedSecret: reservation.secret,
                    },
                })}
                props={{ onReleased: () => startOver(reservation.bookingId) }}
                submitText="Avbryt og start på nytt"
                submitColor="error"
            />
        </>
    }

    return <>
        {calendar}

        {canChangeBookingType &&
            <RadioLarge
                name="Select type"
                options={[
                    {
                        value: 'CABIN',
                        label: 'Hele hytta',
                    },
                    {
                        value: 'BED',
                        label: 'Enkeltseng'
                    }
                ]}
                value={bookingType}
                onChange={setBookingType}
            />
        }

        {(bookingType === 'CABIN' && user) && <>
            <NumberInput
                name="numberOfMembers"
                label="Antall som er medlem i Omega"
                value={numberOfMembers}
                onChange={onWholeNumber(setNumberOfMembers)}
            />
            <NumberInput
                name="numberOfNonMembers"
                label="Antall som ikke er medlem i Omega"
                value={numberOfNonMembers}
                onChange={onWholeNumber(setNumberOfNonMembers)}
            />
        </>}

        {bookingType === 'BED' && <>
            <SelectBedProducts
                amounts={bedAmounts}
                bedProducts={bedProducts}
                onChange={setBedAmounts}
            />
        </>}

        <CabinPriceCalculator price={price} />

        {price.success && (
            <BookAndPay
                // Made anew to close the pop-up when it is open for what is booked.
                key={timesBooked}
                funds={price.data.total}
                availablePaymentMethods={user ? ['STRIPE', 'MANUAL'] : ['STRIPE']}
                availableBalance={user ? availableBalance : undefined}
                customerSessionClientSecret={user ? customerSessionClientSecret : undefined}
                paidById={user?.id}
                getReservation={getReservation}
                onReservationCreated={createdReservation => storeReservation(storageKey, createdReservation)}
                onBooked={clearBooked}
            >
                <TextInput
                    name="firstname"
                    label="Fornavn"
                    value={contactFirstname}
                    onChange={e => setFirstname(e.target.value)}
                    disabled={Boolean(user)}
                    readOnly={Boolean(user)}
                />
                <TextInput
                    name="lastname"
                    label="Etternavn"
                    value={contactLastname}
                    onChange={e => setLastname(e.target.value)}
                    disabled={Boolean(user)}
                    readOnly={Boolean(user)}
                />
                <TextInput
                    name="email"
                    label="E-post"
                    value={contactEmail}
                    onChange={e => setEmail(e.target.value)}
                    disabled={Boolean(user)}
                    readOnly={Boolean(user)}
                />
                <TextInput
                    name="mobile"
                    label="Telefonnummer"
                    value={contactMobile}
                    onChange={e => setMobile(e.target.value)}
                    disabled={Boolean(user)}
                    readOnly={Boolean(user)}
                />

                <TextInput
                    name="tenantNotes"
                    label="Notater til utleier"
                    value={tenantNotes}
                    onChange={e => setTenantNotes(e.target.value)}
                />

                <Checkbox name="acceptedTerms" label="Jeg godtar vilkårene under" required />
            </BookAndPay>
        )}
    </>
}

function reservationOf(answer: Awaited<ReturnType<Reserve>>): ActionReturn<CabinBookingReservation> {
    if (!answer.success) return answer

    const { id, secret, totalPrice, transactionTimeout } = answer.data
    if (transactionTimeout === null) {
        return createActionError('SERVER ERROR', 'Reservasjonen fikk ingen utløpstid.')
    }
    return { success: true, data: { bookingId: id, secret, totalPrice, expiresAt: transactionTimeout } }
}

function hasRunOut({ reservation }: Pick<HeldReservation, 'reservation'>) {
    return reservation !== null && reservation.expiresAt.getTime() <= Date.now()
}

function isSameStay(one: DateRange, other: DateRange) {
    return one.start?.getTime() === other.start?.getTime() && one.end?.getTime() === other.end?.getTime()
}

type HeldReservation = {
    inputsKey: string,
    answer: Promise<ActionReturn<CabinBookingReservation>>,
    /** Null until the server has answered. */
    reservation: CabinBookingReservation | null,
}

type ReservedStay = { reservation: CabinBookingReservation, bookingType: BookingType, dateRange: DateRange }

type BookedStay = {
    bookingType: BookingType,
    dateRange: DateRange,
    bedAmounts: BedAmounts,
    /** What the presses still held for other bookings sent. */
    otherPresses: string[],
}

type BookingProps = {
    cabinAvailability: BookingFiltered[],
    releaseUntil: Date,
    cabinProducts: CabinProductExtended[],
    pricePeriods: PricePeriod[],
    availableBalance?: number,
    customerSessionClientSecret?: string,
}

type Reserve = (
    bookingType: BookingType,
    bookingProducts: { cabinProductId: number, quantity: number }[],
    data: {
        base: { start: Date, end: Date, tenantNotes: string, acceptedTerms: boolean },
        members: { numberOfMembers: number, numberOfNonMembers: number },
        contact: { firstname: string, lastname: string, email: string, mobile: string },
    },
) => Promise<ActionReturn<{ id: number, secret: string, totalPrice: number, transactionTimeout: Date | null }>>
