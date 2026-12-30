/**
 * Escapes a CSV cell and neutralizes spreadsheet formula injection (CWE-1236)
 * for values starting with `=`, `+`, `-`, `@`, tab, or carriage return.
 */
export function escapeCsvCell(value: unknown): string {
    const raw = value === null || value === undefined ? '' : String(value)
    const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
    const escaped = neutralized.replace(/"/g, '""')
    return /[",\r\n]/.test(escaped) ? `"${escaped}"` : escaped
}
