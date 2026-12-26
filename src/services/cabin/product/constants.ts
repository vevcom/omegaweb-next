export const cabinProductPriceIncluder = {
    CabinProductPrice: {
        include: {
            PricePeriod: true
        },
        orderBy: { id: 'asc' },
    }
} as const
