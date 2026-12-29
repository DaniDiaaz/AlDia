// Importamos router de Express para crear rutas independientes.
import { Router } from 'express'

// Importamos las funciones que preparan nombres y valores para SQL de forma segura.
import { escapeIdentifier, escapeLiteral } from 'pg'

// Importamos el pool de conexiones con Postgre.
import { pool } from '../config/database.js'

// Creamos el router de exportación. Todas sus rutas son de solo lectura.
const router = Router()

// Orden de la copia: las categorías van primero porque las demás tablas dependen de ellas.
// Las principales se guardan antes que sus subcategorías.
const BACKUP_TABLES = [
    { name: 'categories', orderBy: 'parent_id NULLS FIRST, id' },
    { name: 'transactions', orderBy: 'id' },
    { name: 'budgets', orderBy: 'id' }
]

// Conservamos los valores tal como los devuelve Postgre, sin convertir importes ni fechas.
const rawTypes = { getTypeParser: () => (value: unknown) => value }

// Preparamos un texto para el CSV.
function toCsvText(value: string | null): string {
    let text = value ?? ''

    // Evitamos que Excel interprete como fórmula un texto que empiece por estos caracteres.
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`

    return `"${text.replaceAll('"', '""')}"`
}

// Descargamos los movimientos en un CSV preparado para Excel en español.
router.get('/transactions', async (_req, res) => {
    try {
        const result = await pool.query(
            `
            SELECT
                to_char(t.transaction_date, 'DD/MM/YYYY') AS date,
                t.type,
                COALESCE(parent.name, c.name) AS category,
                CASE WHEN parent.id IS NULL THEN '' ELSE c.name END AS subcategory,
                t.description,
                t.amount::text AS amount
            FROM transactions t
            INNER JOIN categories c ON c.id = t.category_id
            LEFT JOIN categories parent ON parent.id = c.parent_id
            ORDER BY t.transaction_date DESC, t.id DESC
            `
        )

        const lines = result.rows.map((row) => [
            row.date,
            row.type === 'income' ? 'Ingreso' : 'Gasto',
            toCsvText(row.category),
            toCsvText(row.subcategory),
            toCsvText(row.description),
            // Los gastos van en negativo para poder sumar la columna directamente.
            (row.type === 'income' ? '' : '-') + row.amount.replace('.', ',')
        ].join(';'))

        const header = 'Fecha;Tipo;Categoría;Subcategoría;Descripción;Importe'

        // El carácter inicial (BOM) indica a Excel que el archivo es UTF-8.
        res.set('Cache-Control', 'no-store')
        res.type('text/csv').send('\uFEFF' + [header, ...lines].join('\r\n') + '\r\n')
    } catch (error) {
        console.error('Error al exportar los movimientos:', error)

        res.status(500).json({
            status: 'error',
            message: 'No se pudieron exportar los movimientos.'
        })
    }
})

// Descargamos una copia completa en SQL. No incluye la contraseña de administrador.
router.get('/backup', async (_req, res) => {
    try {
        const client = await pool.connect()
        let failure: Error | undefined

        try {
            // Leemos todas las tablas en el mismo instante. READ ONLY impide modificar nada.
            await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY')

            const parts = [
                '-- Copia de seguridad de AlDía.',
                `-- Fecha: ${new Date().toISOString()}`,
                '--',
                '-- Para restaurarla en una base de datos vacía, ejecuta antes database/schema.sql.',
                '-- Si ya hay datos con los mismos identificadores, falla sin modificar nada.',
                '',
                "SET client_encoding = 'UTF8';",
                '',
                'BEGIN;'
            ]

            for (const { name, orderBy } of BACKUP_TABLES) {
                const result = await client.query({
                    text: `SELECT * FROM public.${name} ORDER BY ${orderBy}`,
                    types: rawTypes
                })
                const columns = result.fields.map((field) => field.name)
                const columnList = columns.map((column) => escapeIdentifier(column)).join(', ')

                parts.push('', `-- ${name}: ${result.rows.length} registros.`)

                for (const row of result.rows) {
                    const values = columns.map((column) =>
                        row[column] === null ? 'NULL' : escapeLiteral(row[column])
                    )
                    parts.push(`INSERT INTO public.${name} (${columnList}) VALUES (${values.join(', ')});`)
                }

                // Ajustamos el contador para que los próximos registros no repitan identificador.
                parts.push(
                    `SELECT setval(pg_get_serial_sequence('public.${name}', 'id'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM public.${name};`
                )
            }

            await client.query('COMMIT')
            parts.push('', 'COMMIT;', '')

            res.set('Cache-Control', 'no-store')
            res.type('application/sql').send(parts.join('\n'))
        } catch (error) {
            failure = error instanceof Error ? error : new Error(String(error))
            throw error
        } finally {
            // Si algo ha fallado, descartamos la conexión para no reutilizar una transacción abierta.
            client.release(failure)
        }
    } catch (error) {
        console.error('Error al crear la copia de seguridad:', error)

        res.status(500).json({
            status: 'error',
            message: 'No se pudo crear la copia de seguridad.'
        })
    }
})

// Exportamos el router para utilizarlo en index.ts.
export default router
