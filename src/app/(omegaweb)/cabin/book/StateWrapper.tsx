'use client'
import CabinCalendar from './CabinCalendar'
import CabinPriceCalculator from './CabinPriceCalculator'
import SelectBedProducts from './SelectBedProduct'
import PayForReservation from './PayForReservation'
import BookAndPay, { bookAndPayPopUpKey } from './BookAndPay'
import { daysAreTaken } from './bookingCollision'
import { onWholeNumber } from './onWholeNumber'
import { priceBooking } from './priceBooking'
import { clearStoredReservation, reservationStorageKey, storeReservation } from './storedReservation'
import { useHeldReservations } from './useHeldReservations'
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
import { cabinBookingClientCapabilities } from '@/capabilities/cabin/booking/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { createActionError } from '@/services/actionError'
import { PopUpContext } from '@/contexts/PopUp'
import { useContext, useMemo, useState } from 'react'
import type { CabinBookingReservation } from './BookAndPay'
import type { CabinProductExtended } from '@/services/cabin/product/types'
import type { BookingFiltered } from '@/services/cabin/booking/types'
import type { DateRange } from './CabinCalendar'
import type { BedAmounts } from './SelectBedProduct'
import type { BookingType, PricePeriod } from '@/prisma-generated-pn-types'
import type { ActionReturn } from '@/services/actionTypes'
import type { Awaitable } from '@/lib/awaitable'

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

    const [booked, setBooked] = useState<BookedStay | null>(null)
    const [timesBooked, setTimesBooked] = useState(0)
    const popUps = useContext(PopUpContext)

    const session = useSession()
    const storageKey = session.loading ? null : reservationStorageKey(session.session.user?.id ?? null)
    const { checked, reservation, reservedStay, reserveOnce, letGoOf, showNoneWaiting } = useHeldReservations(
        storageKey,
        cabinAvailability,
    )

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

    const products = useMemo(() => selectedProducts.map(product => ({
        product,
        quantity: bookingType === 'BED' ? bedAmounts[product.id] ?? 0 : 1,
    })), [bookingType, selectedProducts, bedAmounts])

    const bookingProducts = products
        .map(({ product, quantity }) => ({ cabinProductId: product.id, quantity }))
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
        products,
        startDate: dateRange.start,
        endDate: dateRange.end,
        numberOfMembers,
        numberOfNonMembers,
    }), [products, dateRange, numberOfMembers, numberOfNonMembers, pricePeriods])

    if (session.loading || !checked || !storageKey) {
        return <>Laster inn...</>
    }

    if (!canBookCabin && !canBookBed) {
        return <>Du kan ikke booke hytta.</>
    }

    const canChangeBookingType = canBookCabin && canBookBed

    const user = session.session.user

    const contactFirstname = user?.firstname ?? firstname
    const contactLastname = user?.lastname ?? lastname
    const contactEmail = user?.email ?? email
    const contactMobile = user?.mobile ?? mobile

    const startOver = (bookingId: number) => {
        clearStoredReservation(storageKey, bookingId)
        showNoneWaiting()
    }

    const clearBooked = (bookingId: number) => {
        // The same beds and nights chosen again are another booking. One reserved since still waits.
        const stillHeld = letGoOf(bookingId)
        clearStoredReservation(storageKey, bookingId)
        // This is called as it was when the booking was sent, so `dateRange`, `bedAmounts` and `inputsKey` are what was
        // booked. Another press that sent the same would pay for it once more.
        const otherPresses = stillHeld.filter(key => key !== inputsKey)
        setBooked({ bookingType, dateRange, bedAmounts, otherPresses })
    }

    // Reserves the booking (first step of the reserve-then-pay flow) right before payment is
    // submitted. cabinBookingOperations.createPayment (called next, inside
    // BookAndPay) never creates a booking itself - it only pays for one created
    // here.
    const getReservation = (): Awaitable<ActionReturn<CabinBookingReservation>> => {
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

        return reserveOnce(inputsKey, { bookingType, dateRange }, () => reserve(bookingType, bookingProducts, {
            base: baseData,
            members: { numberOfMembers, numberOfNonMembers },
            contact: { firstname, lastname, email, mobile },
        }).then(reservationOf, () => createActionError('UNKNOWN ERROR')))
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

function isSameStay(one: DateRange, other: DateRange) {
    return one.start?.getTime() === other.start?.getTime() && one.end?.getTime() === other.end?.getTime()
}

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
