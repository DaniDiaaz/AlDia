// Importamos el cliente común de la API.
import { apiRequest } from '@/services/apiClient'

// Estructura de un presupuesto recibido desdel el backend.
export interface Budget {
    id: number
    category_id: number
    budget_month: string
    monthly_limit: number
    category_name: string
    category_color: string
    category_icon: string | null
    // Importe gastado durante el mes.
    spent: number
    // Dinero que queda disponible del presupuesto.
    remaining: number
    // Porcentaje del presupuesto que ya se ha consumido.
    percentage_used: number
}

// Datos necesarios para crear un presupuesto.
export interface BudgetData {
    category_id: number
    budget_month: string
    monthly_limit: number
}

// Obtener todos los presupuestos de un mes concreto.
export async function getBudgets(month: string): Promise<Budget[]> {
    const data = await apiRequest<{ budgets: Budget[] }>(
        `/budgets?month=${encodeURIComponent(month)}`,
        'Error al obtener los presupuestos.'
    )

    // Comprobamos que la respuesta contiene un array de presupuestos.
    if (!Array.isArray(data?.budgets)) {
        throw new Error('La respuesta de presupuestos no es válida.')
    }

    // Convertimos los importes recibidos de Postgre a números.
    return data.budgets.map((budget) => ({
        ...budget,
        monthly_limit: Number(budget.monthly_limit),
        spent: Number(budget.spent),
        remaining: Number(budget.remaining),
        percentage_used: Number(budget.percentage_used)
    }))
}

// Crear un nuevo presupuesto.
export async function createBudget(budget: BudgetData): Promise<void> {
    await apiRequest('/budgets', 'Error al crear el presupuesto.', {
        method: 'POST',
        body: budget
    })
}

// Copiar al mes indicado los presupuestos del mes anterior que falten.
// Devuelve el mensaje con el resultado.
export async function copyPreviousBudgets(budget_month: string): Promise<string> {
    const result = await apiRequest<{ message: string }>(
        '/budgets/copy-previous',
        'Error al copiar los presupuestos.',
        { method: 'POST', body: { budget_month } }
    )

    return result.message
}

// Modificar el límite mensual de un presupuesto.
export async function updateBudget(
    id: number,
    monthly_limit: number
): Promise<void> {
    await apiRequest(`/budgets/${id}`, 'Error al actualizar el presupuesto.', {
        method: 'PUT',
        body: { monthly_limit }
    })
}

// Eliminar un presupuesto.
export async function deleteBudget(id: number): Promise<void> {
    await apiRequest(`/budgets/${id}`, 'Error al eliminar el presupuesto.', {
        method: 'DELETE'
    })
}
