// Obtenemos el mes actual (YYYY-MM) utilizando la hora local, no la UTC.
export function getCurrentMonth(): string {
    const now = new Date()

    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}
