// Importamos router para crear las rutas de presupuestos.
import { Router } from "express"

// Importamos la conexión con Postgre.
import { pool } from "../config/database.js"

// Creamos el router de presupuestos.
const router = Router();

// Obtenemos todos los presupuestos del mes.
router.get("/", async (req, res) => {
  try {
    // Recibimos el mes mediante el parámetro ?month=YYYY-MM.
    const month = String(req.query.month ?? "");

    // Comprobamos que el formato del mes sea correcto.
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      return res.status(400).json({
        status: "error",
        message: "Debes indicar un mes válido con formato YYYY-MM",
      });
    }

    // Consultamos los presupuestos y calculamos el gasto real de cada categoría.
    // También incluimos los gastos de todas sus subcategorías.
    const result = await pool.query(
      `WITH RECURSIVE category_tree AS (
        -- Obtenemos cada categoría asignada a un presupuesto.
        SELECT
            b.id AS budget_id,
            b.category_id AS descendant_id
        FROM budgets b
        WHERE b.budget_month = $1::date

        UNION ALL

        -- Añadimos las subcategorías de cada categoría.
        SELECT
            ct.budget_id,
            c.id AS descendant_id
        FROM category_tree ct
        INNER JOIN categories c ON c.parent_id = ct.descendant_id
    )
    SELECT
        b.id,
        b.category_id,
        b.budget_month::text AS budget_month,
        b.monthly_limit,
        b.created_at,
        b.updated_at,
        c.name AS category_name,
        c.color AS category_color,
        c.icon AS category_icon,

        -- Sumamos los gastos de la categoría y sus subcategorías.
        COALESCE(SUM(t.amount), 0) AS spent,

        -- Calculamos cuánto dinero queda disponible.
        b.monthly_limit - COALESCE(SUM(t.amount), 0) AS remaining,

        -- Calculamos el porcentaje del presupuesto utilizado.
        CASE
            WHEN b.monthly_limit > 0 THEN
                ROUND(
                    COALESCE(SUM(t.amount), 0) * 100.0 / b.monthly_limit,
                    2
                )
            ELSE 0
        END AS percentage_used

    FROM budgets b

    INNER JOIN categories c ON c.id = b.category_id

    -- Relacionamos cada presupuesto con su categoría y descendientes.
    LEFT JOIN category_tree ct ON ct.budget_id = b.id

    -- Buscamos las transacciones correspondientes al mes seleccionado.
    LEFT JOIN transactions t
        ON t.category_id = ct.descendant_id
        AND t.type = 'expense'
        AND t.transaction_date >= b.budget_month
        AND t.transaction_date < (b.budget_month + INTERVAL '1 month')

    WHERE b.budget_month = $1::date

    GROUP BY
        b.id,
        b.category_id,
        b.budget_month,
        b.monthly_limit,
        b.created_at,
        b.updated_at,
        c.name,
        c.color,
        c.icon

    ORDER BY c.name ASC`,
      [`${month}-01`],
    );

    // Devolvemos los presupuestos encontrados.
    return res.json({
      status: "ok",
      total: result.rows.length,
      budgets: result.rows,
    });
  } catch (error) {
    console.error("Error al consultar presupuestos:", error);

    return res.status(500).json({
      status: "error",
      message: "No se pudieron consultar los presupuestos.",
    });
  }
});

// Creamos un nuevo presupuesto.
router.post("/", async (req, res) => {
  try {
    // Recibimos los datos enviados desde el frontend.
    const { category_id, budget_month, monthly_limit } = req.body;

    // Validamos que la categoría sea un identificador numérico válido.
    const categoryId = Number(category_id);

    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      return res.status(400).json({
        status: "error",
        message: "La categoría indicada no es válida.",
      });
    }

    // Comprobamos el formato y la validez del mes.
    if (
      typeof budget_month !== "string" ||
      !/^\d{4}-(0[1-9]|1[0-2])$/.test(budget_month)
    ) {
      return res.status(400).json({
        status: "error",
        message: "El mes debe tener el formato YYYY-MM.",
      });
    }

    // Validamos el límite mensual.
    const monthlyLimit = Number(monthly_limit);

    if (!Number.isFinite(monthlyLimit) || monthlyLimit <= 0) {
      return res.status(400).json({
        status: "error",
        message: "El límite mensual debe ser mayor que cero.",
      });
    }

    // Comprobamos que la categoría exista y sea de tipo gasto.
    const category = await pool.query(
      `SELECT id
             FROM categories
             WHERE id = $1 AND type = 'expense'`,
      [categoryId],
    );

    if (category.rows.length === 0) {
      return res.status(400).json({
        status: "error",
        message: "La categoría no existe o no es una categoría de gasto.",
      });
    }

    // Insertamos el presupuesto en la base de datos.
    const result = await pool.query(
      `INSERT INTO budgets (
                category_id,
                budget_month,
                monthly_limit
            )
            VALUES ($1, $2::date, $3)
            RETURNING
                id,
                category_id,
                budget_month::text AS budget_month,
                monthly_limit,
                created_at,
                updated_at`,
      [categoryId, `${budget_month}-01`, monthlyLimit],
    );

    // Devolvemos el presupuesto creado.
    return res.status(201).json({
      status: "ok",
      message: "Presupuesto creado correctamente.",
      budget: result.rows[0],
    });
  } catch (error) {
    // Detectamos si ya existe un presupuesto para esa categoría y mes.
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      return res.status(409).json({
        status: "error",
        message: "Ya existe un presupuesto para esta categoría en ese mes.",
      });
    }

    console.error("Error al crear el presupuesto:", error);

    return res.status(500).json({
      status: "error",
      message: "No se pudo crear el presupuesto.",
    });
  }
});

// Copiamos al mes indicado los presupuestos del mes anterior que todavía no existan.
router.post("/copy-previous", async (req, res) => {
  try {
    const budgetMonth = req.body?.budget_month;

    // Comprobamos el formato y la validez del mes de destino.
    if (
      typeof budgetMonth !== "string" ||
      !/^\d{4}-(0[1-9]|1[0-2])$/.test(budgetMonth)
    ) {
      return res.status(400).json({
        status: "error",
        message: "El mes debe tener el formato YYYY-MM.",
      });
    }

    // Una única sentencia: se copian todos los que faltan o, si hay un error, ninguno.
    // Los presupuestos que ya existen en el mes de destino no se modifican.
    const result = await pool.query(
      `WITH previous AS (
          SELECT category_id, monthly_limit
          FROM budgets
          WHERE budget_month = ($1::date - INTERVAL '1 month')::date
        ),
        inserted AS (
          INSERT INTO budgets (category_id, budget_month, monthly_limit)
          SELECT p.category_id, $1::date, p.monthly_limit
          FROM previous p
          WHERE NOT EXISTS (
            SELECT 1
            FROM budgets b
            WHERE b.category_id = p.category_id AND b.budget_month = $1::date
          )
          ON CONFLICT DO NOTHING
          RETURNING id
        )
        SELECT
          (SELECT COUNT(*) FROM previous)::int AS available,
          (SELECT COUNT(*) FROM inserted)::int AS copied`,
      [`${budgetMonth}-01`],
    );

    const { available, copied } = result.rows[0];

    if (available === 0) {
      return res.status(404).json({
        status: "error",
        message: "El mes anterior no tiene presupuestos para copiar.",
      });
    }

    let message = `Se han copiado ${copied} presupuestos.`;

    if (copied === 0) {
      message = "Ya tenías todos los presupuestos del mes anterior.";
    } else if (copied === 1) {
      message = "Se ha copiado 1 presupuesto.";
    }

    return res.json({ status: "ok", message, copied });
  } catch (error) {
    console.error("Error al copiar los presupuestos:", error);

    return res.status(500).json({
      status: "error",
      message: "No se pudieron copiar los presupuestos.",
    });
  }
});

// Modificamos el límite de un presupuesto existente.
router.put("/:id", async (req, res) => {
  try {
    // Obtenemos el identificador de la URL.
    const id = Number(req.params.id);

    // Recibimos el nuevo límite.
    const monthlyLimit = Number(req.body.monthly_limit);

    // Validamos el identificador.
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        status: "error",
        message: "El identificador del presupuesto no es válido.",
      });
    }

    // Validamos el nuevo límite.
    if (!Number.isFinite(monthlyLimit) || monthlyLimit <= 0) {
      return res.status(400).json({
        status: "error",
        message: "El límite mensual tiene que ser mayor que cero.",
      });
    }

    // Actualizamos el presupuesto.
    const result = await pool.query(
      `UPDATE budgets
             SET monthly_limit = $1,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $2
             RETURNING
                id,
                category_id,
                budget_month::text AS budget_month,
                monthly_limit,
                updated_at`,
      [monthlyLimit, id],
    );

    // Comprobamos si existía el presupuesto.
    if (result.rows.length === 0) {
      return res.status(404).json({
        status: "error",
        message: "No se ha encontrado el presupuesto.",
      });
    }

    // Devolvemos el presupuesto actualizado.
    return res.json({
      status: "ok",
      message: "Presupuesto actualizado correctamente.",
      budget: result.rows[0],
    });
  } catch (error) {
    console.error("Error al actualizar presupuesto:", error);

    return res.status(500).json({
      status: "error",
      message: "No se pudo actualizar el presupuesto.",
    });
  }
});

// Eliminamos un presupuesto.
router.delete("/:id", async (req, res) => {
  try {
    // Obtenemos el identificador del presupuesto.
    const id = Number(req.params.id);

    // Validamos el identificador.
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        status: "error",
        message: "El identificador del presupuesto no es válido.",
      });
    }

    // Eliminamos el presupuesto indicado.
    const result = await pool.query(
      "DELETE FROM budgets WHERE id = $1 RETURNING id",
      [id],
    );

    // Comprobamos si existía el presupuesto.
    if (result.rows.length === 0) {
      return res.status(404).json({
        status: "error",
        message: "No se ha encontrado el presupuesto.",
      });
    }

    // Confirmamos la eliminación.
    return res.json({
      status: "ok",
      message: "Presupuesto eliminado correctamente.",
    });
  } catch (error) {
    console.error("Error al eliminar el presupuesto:", error);

    return res.status(500).json({
      status: "error",
      message: "No se pudo eliminar el presupuesto.",
    });
  }
});

// Exportamos el router para utilizarlo en el servidor principal.
export default router;
