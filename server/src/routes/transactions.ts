// Importamos router de Express para crear rutas independientes.
import { Router } from "express";

// Importamos el pool de conexiones con Postgre.
import { pool } from "../config/database.js";

// Importamos el middleware que comprueba los permisos de administrador.
import requireAdmin from '../middleware/requireAdmin.js'

// Creamos el router de transacciones.
const router = Router()

// Obtenemos todas sus transacciones junto con su categoría.
router.get('/', async (_req, res) => {
    try {
        // Consultamos las transacciones y sus categorías asociadas.
        const result = await pool.query(
            `
            SELECT
                t.id,
                t.type,
                t.description,
                t.amount,
                t.category_id,
                -- Devolvemos la fecha como texto para evitar conversiones de zona horaria.
                t.transaction_date::text AS transaction_date,
                t.created_at,
                t.updated_at,
                c.name AS category_name,
                c.color AS category_color,
                c.icon AS category_icon,
                c.parent_id AS category_parent_id
            FROM transactions t
            INNER JOIN categories c ON c.id = t.category_id
            ORDER BY t.transaction_date DESC, t.id DESC
            `
        );

        // Devolvemos las transacciones encontradas.
        res.json({
            status: 'ok',
            total: result.rowCount,
            transaction: result.rows,
        });
    } catch (error) {
        // Registramos el error para poder diagnosticarlo.
        console.error("Error al obtener las transacciones:", error)

        // Informamos al cliente de que ha ocurrido un error.
        res.status(500).json({
            status: 'error',
            message: 'No se pudieron obtener las transacciones.',
        });
    }
});

// Creamos una nueva transacción.
router.post('/',requireAdmin, async (req, res) => {
    try {
        // Recogemos los datos enviados desde el frontend.
        const { type, description, amount, category_id, transaction_date} = req.body

        // Comprobamos que el tipo sea válido.
        if (!['income', 'expense'].includes(type)) {
            return res.status(400).json({
                status: 'error',
                message: 'El tipo de transacción no es válido.',
            })
        }

        // Validamos que la descripción no esté vacía.
        if (typeof description !== 'string' || !description.trim()) {
            return res.status(400).json({
                status: 'error',
                message: 'La descripción es obligatoria.',
            })
        }

        // Validamos que el importe sea un número positivo y válido.
        const parsedAmount = Number(amount)

        if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
            return res.status(400).json({
                status: 'error',
                message: 'El importe debe ser un número mayor que cero.',
            })
        }

        // Comprobamos que el ID de la categoría sea válido.
        const parsedCategoryId = Number(category_id)

        if (!Number.isInteger(parsedCategoryId) || parsedCategoryId <= 0) {
            return res.status(400).json({
                status: 'error',
                message: 'Debes seleccionar una categoría válida.',
            })
        }

        // Validamos el formato de la fecha.
        if (
            typeof transaction_date !== 'string' ||
            !/^\d{4}-\d{2}-\d{2}$/.test(transaction_date)
        ) {
            return res.status(400).json({
                status: 'error',
                message: 'La fecha no es válida.',
            })
        }

        // Comprobamos que la fecha exista realmente.
        const parsedDate = new Date(`${transaction_date}T00:00:00.000Z`)

        if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== transaction_date) {
            return res.status(400).json({
                status: 'error',
                message: 'La fecha no existe.',
            })
        }

        // Comprobamos que la categoría exista y sea del mimso tipo.
        const categoryResult = await pool.query(
            `
            SELECT id
            FROM categories
            WHERE id = $1 AND type = $2
            `,
            [parsedCategoryId, type]
        )

        if (categoryResult.rowCount === 0) {
            return res.status(400).json({
                status: 'error',
                message: 'La categoría no existe o no corresponde al tipo de transacción.',
            })
        }

        // Guardamos la transacción en Postgre.
        const result = await pool.query(
            `
            INSERT INTO transactions (
                type,
                description,
                amount,
                category_id,
                transaction_date
            )
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *
            `,
            [
                type,
                description.trim(),
                parsedAmount,
                parsedCategoryId,
                transaction_date,
            ]
        );

        // Devolvemos la transacción recién creada.
        res.status(201).json({
            status: 'ok',
            message: 'Transacción creada correctamente.',
            transaction: result.rows[0],
        })
    } catch (error) {
        // Registramos cualquier error inesperado.
        console.error('Error al crear la transacción:', error)

        res.status(500).json({
            status: 'error',
            message: 'No se pudo crear la transacción.'
        })
    }
})

// Actualizamos una transacción existente.
router.put('/:id',requireAdmin, async (req, res) => {
    try {
        // Obtenemos el ID de la transacción de la URL.
        const id = Number(req.params.id)

        // Comprobamos que el ID sea válido.
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                status: 'error',
                message: 'El ID de la transacción no es válido.',
            })
        }

        // Recogemos los datos enviados desde el frontend.
        const { type, description, amount, category_id, transaction_date } = req.body

        // Validamos el tipo de transacción.
        if (!['income', 'expense'].includes(type)) {
            return res.status(400).json({
                status: 'error',
                message: 'El tipo de transacción no es válido.',
            })
        }

        // Validamos la descripción.
        if (typeof description !== 'string' || !description.trim()) {
            return res.status(400).json({
                status: 'error',
                message: 'La descripción es obligatoria.',
            })
        }

        // Validamos el importe.
        const parsedAmount = Number(amount)

        if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
            return res.status(400).json({
                status: 'error',
                message: 'El importe debe ser mayor que cero.',
            })
        }

        // Validamos el ID de categoría.
        const parsedCategoryId = Number(category_id)

        if (!Number.isInteger(parsedCategoryId) || parsedCategoryId <= 0) {
            return res.status(400).json({
                status: 'error',
                message: 'Debes seleccionar una categoría válida.',
            })
        }

        // Validamos el formato y la existencia de la fecha.
        if (
            typeof transaction_date !== 'string' ||
            !/^\d{4}-\d{2}-\d{2}$/.test(transaction_date)
        ) {
            return res.status(400).json({
                status: 'error',
                message: 'La fecha no es válida.',
            })
        }

        const parsedDate = new Date(`${transaction_date}T00:00:00.000Z`)

        if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== transaction_date) {
            return res.status(400).json({
                status: 'error',
                message: 'La fecha no existe.',
            })
        }

        // Comprobamos que la categoría exista y coincida con el tipo.
        const categoryResult = await pool.query(
            "SELECT id FROM categories WHERE id = $1 AND type = $2",
            [parsedCategoryId, type]
        );

        if (categoryResult.rowCount === 0) {
            return res.status(400).json({
                status: "error",
                message: "La categoría no existe o no corresponde al tipo de transacción.",
            });
        }

        // Actualizamos los datos de la transacción.
        const result = await pool.query(
            `
            UPDATE transactions
            SET
                type = $1,
                description = $2,
                amount = $3,
                category_id = $4,
                transaction_date = $5,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $6
            RETURNING *
            `,
            [
                type,
                description.trim(),
                parsedAmount,
                parsedCategoryId,
                transaction_date,
                id,
            ]
        );

        // Comprobamos si la transacción existía.
        if (result.rowCount === 0) {
            return res.status(404).json({
                status: "error",
                message: "La transacción no existe.",
            });
        }

        // Devolvemos la transacción actualizada.
        res.json({
            status: "ok",
            message: "Transacción actualizada correctamente.",
            transaction: result.rows[0],
        });
    } catch (error) {
        // Registramos los errores inesperados.
        console.error("Error al actualizar la transacción:", error);

        res.status(500).json({
            status: "error",
            message: "No se pudo actualizar la transacción.",
        });
    }
});

// Eliminamos una transacción existente.
router.delete('/:id',requireAdmin, async (req, res) => {
    try {
        // Obtenemos el ID de la transacción de la URL.
        const id = Number(req.params.id)

        // Comprobamos que el ID sea válido.
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                status: 'error',
                message: 'El ID de la transacción no es válido.',
            })
        }

        // Eliminamos la transacción de Postgre.
        const result = await pool.query(
            'DELETE FROM transactions WHERE id = $1 RETURNING id',
            [id]
        )

        // Comprobamos si existía la transacción.
        if (result.rowCount === 0) {
            return res.status(404).json({
                status: 'error',
                message: 'La transacción no existe.',
            })
        }

        // Confirmamos que se ha eliminado correctamente.
        res.json({
            status: 'ok',
            message: 'Transacción eliminada correctamente.',
            id: result.rows[0].id,
        })
    } catch (error) {
        // Registramos cualquier error inesperado.
        console.error('Error al eliminar la transacción:', error)

        res.status(500).json({
            status: 'error',
            message: 'No se pudo eliminar la transacción.',
        })
    }
})
   
// Exportamos el router para utilizarlo en index.ts.
export default router;