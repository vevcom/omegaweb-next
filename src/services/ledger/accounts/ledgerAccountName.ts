/** What an account is called. One without a name, or with an empty or a blank one, is called `unnamed`. */
export function ledgerAccountName(
    { id, name }: { id: number, name: string | null },
    unnamed = `Konto ${id}`,
) {
    return name?.trim() || unnamed
}
