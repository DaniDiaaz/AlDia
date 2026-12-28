// Importamos router de Express para crear rutas independientes.
import { Router } from "express"

// Importamos el pool de conexiones con Postgre.
import { pool } from "../config/database.js"

// Creamos el router de categorías.
const router = Router()

// Obtenemos todas las categorías incluyendo la categoría padre.
router.get('/', async (_req, res) => {
    try {
        // Consultamos las categorías y obtenemos el nombre de su categoría principal.
        const result = await pool.query(`
      SELECT
        category.id,
        category.name,
        category.type,
        category.color,
        category.icon,
        category.parent_id,
        parent.name AS parent_name
      FROM public.categories AS category
      LEFT JOIN public.categories AS parent
        ON category.parent_id = parent.id
      ORDER BY
        category.type,
        parent.name NULLS FIRST,
        category.name
    `)

    // Devolvemos las categorías en formato JSON.
    res.json({
        status: 'ok',
        total: result.rows.length,
        categories: result.rows,
    })
    } catch (error) {
        // Registramos el error para gestionar su diagnóstico.
        console.error('Error al obtener las categorías:', error)

        // Informamos al cliente de que no se pudieron obtener las categorías.
        res.status(500).json({
            status: 'error',
            message: 'No se pudieron obtener las categorías.'
        })
    }
})

// Creamos una categoría o una subcategoría nueva.
router.post('/', async (req, res) => {
    try {
        // Recuperamos los datos enviados desde el frontend.
        const { name, type, color, icon, parent_id } = req.body

        // Comprobamos que el nombre sea válido.
        if (typeof name !== 'string' || !name.trim()) {
            res.status(400).json({
                status: 'error',
                message: 'El nombre de la categoría es obligatorio.',
            })
            return
        }

        // Comprobamos que el tipo sea ingreso o gasto.
        if (type !== 'income' && type !== 'expense') {
            res.status(400).json({
                status: 'error',
                message: 'El tipo debe ser income o expense.',
            })
            return
        }

        // Validamos el color hexadecimal, si se ha enviado.
        const categoryColor = color ?? '#64748b'

        if (
            typeof categoryColor !== 'string' ||
            !/^#[0-9a-fA-F]{6}$/.test(categoryColor)
        ) {
            res.status(400).json({
                status: 'error',
                message: 'El color debe tener un formato hexadecimal válido.',
            })
            return
        }

        // Convertimos el identificador del padre a número.
        const parentId =
            parent_id === null || parent_id === undefined || parent_id === ''
            ? null
            : Number(parent_id)

        // Comprobamos que el identificador del padre sea válido.
        if (parentId !== null && (!Number.isInteger(parentId) || parentId <= 0)) {
            res.status(400).json({
                status: 'error',
                message: 'La categoría principal no es válida.'
            })
            return
        }

        // Si se crea una subcategoría, comprobamos que su padre exista, sea del mismo tipo y no
        // sea a su vez una subcategoría.
        if (parentId !== null) {
            const parentResult = await pool.query(
                `SELECT id, type, parent_id
                FROM public.categories
                WHERE id = $1`,
                [parentId]
            )

            if (parentResult.rows.length === 0) {
                res.status(400).json({
                    status: 'error',
                    message: 'La categoría principal no existe.'
                })
                return
            }

            const parent = parentResult.rows[0]

            if (parent.type !== type || parent.parent_id !== null) {
                res.status(400).json({
                    status: 'error',
                    message: 'La categoría principal no es válida para este tipo.'
                })
                return
            }
        }

        // Validamos el icono opcional.
        if (icon !== undefined && icon !== null && typeof icon !== 'string') {
            res.status(400).json({
                status: 'error',
                message: 'El icono no tiene un formato válido.'
            })
            return
        }

        // Insertamos la nueva categoría en Postgre.
        const result = await pool.query(
            `INSERT INTO public.categories
            (name, type, color, icon, parent_id)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING id, name, type, color, icon, parent_id`,
            [
                name.trim(),
                type,
                categoryColor,
                icon || null,
                parentId
            ],
        )

        // Devolvemos la categoría creada.
        res.status(201).json({
            status: 'ok',
            message: 'Categoría creada correctamente.',
            category: result.rows[0],
        })
    } catch (error) {
        // El código 23505 indica que se ha repetido un nombre y tipo.
        if (
            typeof error === 'object' &&
            error !== null && 
            'code' in error &&
            error.code === '23505'
        ) {
            res.status(409).json({
                status: 'error',
                message: 'Ya existe una categoría con ese nombre y tipo.',
            })
            return
        }

        // Registramos cualquier otro error inesperado.
        console.error('Error al crear la categoría:', error)

        res.status(500).json({
            status: 'error',
            message: 'No se pudo crear la categoría.'
        })
    }
})

// Actualizamos una categoría existente.
router.put('/:id', async (req, res) => {
    try {
        // Recuperamos el identificador y los datos enviados desde el frontend.
        const id = Number(req.params.id)
        const { name, type, color, parent_id} = req.body

        // Comprobamos que el identificador sea válido.
        if (!Number.isInteger(id) || id <= 0) {
            res.status(400).json({
                status: 'error',
                message: 'El identificador de la categoría no es válido.',
            })
            return
        }

        // Comprobamos que el nombre sea válido.
        if (typeof name !== 'string' || !name.trim()) {
            res.status(400).json({
                status: 'error',
                message: 'El nombre de la categoría es obligatorio.',
            })
            return
        }

        // Comprobamos que el tipo sea ingreso o gasto.
        if (type !== 'income' && type !== 'expense') {
            res.status(400).json({
                status: 'error',
                message: 'El tipo debe ser income o expense.'
            })
            return
        }

        // Validamos el color hexadecimal.
        if (
            typeof color !== 'string' ||
            !/^#[0-9a-fA-F]{6}$/.test(color)
        ) {
            res.status(400).json({
                status: 'error',
                message: 'El color debe tener un formato hexadecimal válido.'
            })
            return
        }

        // Convertimos el identificador del padre a número o null.
        const parentId =
            parent_id === null || parent_id === undefined || parent_id === ''
            ? null
            : Number(parent_id)

        // Comprobamos que el identificador del padre sea válido.
        if (parentId !== null && (!Number.isInteger(parentId) || parentId <= 0)) {
            res.status(400).json({
                status: 'error',
                message: 'La categoría principal no es válida.'
            })
            return
        }

        // Comprobamos que la categoría que queramos editar exista.
        const currentResult = await pool.query(
            `SELECT id, type, parent_id
             FROM public.categories
             WHERE id = $1`,
             [id],
        )

        if (currentResult.rows.length === 0) {
            res.status(400).json({
                status: 'error',
                message: 'La categoría que quieres editar no existe.'
            })
            return
        }

        const currentCategory = currentResult.rows[0]

        // Evitamos que una categoría sea su propia categoría principal.
        if (parentId === id) {
            res.status(400).json({
                status: 'error',
                message: 'Una categoría no puede ser su propia categoría principal.',
            })
            return
        }

        // Comprobamos que la categoría tiene subcategorías.
        const childrenResult = await pool.query(
            `SELECT id
             FROM public.categories
             WHERE parent_id = $1`,
            [id],
        )

        // No permitimos convertir en subcategoría una categoría que ya tiene hijos ni cambiar
        // su tipo, porque dejaría sus subcategorías en una situación inválida.
        if (
            childrenResult.rows.length > 0 &&
            (type !== currentCategory.type || parentId !== null)
        ) {
            res.status(400).json({
                status: 'error',
                message: 'No puedes cambiar el tipo ni la categoría principal porque tiene subcategorías.',
            })
            return
        }

        // No permitimos cambiar el tipo si ya se utiliza, porque sus transacciones y presupuestos
        // quedarían asociados a una categoría del tipo contrario.
        if (type !== currentCategory.type) {
            const usageResult = await pool.query(
                `SELECT
                    EXISTS (SELECT 1 FROM public.transactions WHERE category_id = $1)
                    OR EXISTS (SELECT 1 FROM public.budgets WHERE category_id = $1) AS in_use`,
                [id],
            )

            if (usageResult.rows[0].in_use) {
                res.status(409).json({
                    status: 'error',
                    message: 'No puedes cambiar el tipo porque tiene transacciones o presupuestos asociados.',
                })
                return
            }
        }

        // Si se selecciona una categoría principal, comprobamos que exista, sea del mismo
        // tipo y no sea a su vez una subcategoría.
        if (parentId !== null) {
            const parentResult = await pool.query(
                `SELECT id, type, parent_id
                 FROM public.categories
                 WHERE id = $1`,
                [parentId],
            )

            if (parentResult.rows.length === 0) {
                res.status(400).json({
                    status: 'error',
                    message: 'La categoría principal seleccionada no existe.',
                })
                return
            }

            const parent = parentResult.rows[0]

            if (parent.type !== type || parent.parent_id !== null) {
                res.status(400).json({
                    status: 'error',
                    message: 'La categoría principal no es válida para este tipo.',
                })
                return
            }
        }

        // Actualizamos los datos de la categoría en Postgre.
        const result = await pool.query(
            `UPDATE public.categories
             SET name = $1,
                 type = $2,
                 color = $3,
                 parent_id = $4
             WHERE id = $5
             RETURNING id, name, type, color, icon, parent_id`,
            [name.trim(), type, color, parentId, id],
        )

        // Obtenemos también el nombre de la categoría principal.
        const category = result.rows[0]

        const parentNameResult = parentId === null
            ? { rows: [{ parent_name: null }] }
            : await pool.query(
                `SELECT name AS parent_name
                 FROM public.categories
                 WHERE id = $1`,
                [parentId],
            )

        // Devolvemos la categoría actualizada.
        res.json({
            status: 'ok',
            message: 'Categoría actualizada correctamente.',
            category: {
                ...category,
                parent_name: parentNameResult.rows[0].parent_name,
            },
        })
    } catch (error) {
        // El código 23505 indica que ya existe una categoría con ese nombre y tipo.
        if (
            typeof error === 'object' &&
            error !== null &&
            'code' in error &&
            error.code === '23505'
        ) {
            res.status(409).json({
                status: 'error',
                message: 'Ya existe una categoría con ese nombre y tipo.',
            })
            return
        }

        // Registramos cualquier otro error inesperado.
        console.error('Error al actualizar la categoría:', error)

        res.status(500).json({
            status: 'error',
            message: 'No se pudo actualizar la categoría.'
        })
    }
})

// Eliminamos una categoría existente.
router.delete('/:id', async (req, res) => {
    try {
        // Recuperamos y validamos el identificador de la categoría.
        const id = Number(req.params.id)

        if (!Number.isInteger(id) || id <= 0) {
            res.status(400).json({
                status: 'error',
                message: 'El identificador de la categoría no es válido.',
            })
            return
        }

        // Comprobamos que la categoría exista.
        const categoryResult = await pool.query(
            `SELECT id, name
             FROM public.categories
             WHERE id = $1`,
            [id],
        )

        if (categoryResult.rows.length === 0) {
            res.status(400).json({
                status: 'error',
                message: 'La categoría que quieres eliminar no existe.'
            })
            return
        }

        // Comprobamos si existen subcategorías asociadas.
        const childrenResult = await pool.query(
            `SELECT id
             FROM public.categories
             WHERE parent_id = $1
             LIMIT 1`,
            [id],
        )

        if (childrenResult.rows.length > 0) {
            res.status(400).json({
                status: 'error',
                message: 'No puedes eliminar esta categoría porque tiene subcategorías.',
            })
            return
        }

        // Comprobamos si existen transacciones asociadas.
        const transactionResult = await pool.query(
            `SELECT id
             FROM public.transactions
             WHERE category_id = $1
             LIMIT 1`,
            [id],
        )

        if (transactionResult.rows.length > 0) {
            res.status(409).json({
                status: 'error',
                message: 'No puedes eliminar esta categoría porque tiene transacciones asociadas.',
            })
            return
        }

        // Comprobamos si existen presupuestos asociados para no perderlos.
        const budgetResult = await pool.query(
            `SELECT id
             FROM public.budgets
             WHERE category_id = $1
             LIMIT 1`,
            [id],
        )

        if (budgetResult.rows.length > 0) {
            res.status(409).json({
                status: 'error',
                message: 'No puedes eliminar esta categoría porque tiene presupuestos asociados.',
            })
            return
        }

        // Eliminamos la categoría de Postgre.
        await pool.query(
            `DELETE FROM public.categories
             WHERE id = $1`,
            [id],
        )

        // Confirmamos que la eliminación se ha hecho correctamente.
        res.json({
            status: 'ok',
            message: 'Categoría eliminada correctamente.',
            categoryId: id,
        })
    } catch (error) {
        // Registramos cualquier error inesperado.
        console.error('Error al eliminar la categoría:', error)

        res.status(500).json({
            status: 'error',
            message: 'No se pudo eliminar la categoría.'
        })
    }
})

// Exportamos las rutas para utilizarlas desde index.ts.
export default router