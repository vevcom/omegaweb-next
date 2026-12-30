/** The token of an `Authorization: Bearer <token>` header, or null for a request without one. */
export function bearerTokenOf(request: Request): string | null {
    return /^Bearer (.+)$/i.exec(request.headers.get('authorization') ?? '')?.[1] ?? null
}
