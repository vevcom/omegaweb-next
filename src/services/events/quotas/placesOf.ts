/** The places of the quotas together. In a form a quota may have none set yet. */
export function placesOf(quotas: { places?: number | null }[]) {
    return quotas.reduce((sum, quota) => sum + (quota.places ?? 0), 0)
}
