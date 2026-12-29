/** The ids of the users among those registered, leaving out the guests, who have none. */
export function userIdsOf(registrations: { userId: number | null }[]): number[] {
    return registrations.flatMap(({ userId }) => (userId === null ? [] : [userId]))
}
