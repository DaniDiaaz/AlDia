// Obtenemos la dirección del backend desde las variables de entorno.
// Si no está definida, utilizamos la dirección local por defecto.
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api'

// Obtenemos las cebeceras necesarias para las operaciones de admin.
function getAuthHeaders(): HeadersInit {
    const token = sessionStorage.getItem('finance_admin_token')

    return {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
    }
}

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
    const response = await fetch(`${API_URL}/budgets?month=${month}`)

    if (!response.ok) {
        throw new Error('Error al obtener los presupuestos')
    }

    const data = await response.json()

    // Comprobamos que la respuesta contiene un array de presupuestos.
    if (!Array.isArray(data.budgets)) {
        throw new Error('La repuesta de presupuestos no es válida.')
    }

    // Convertimos los importes recibidos de Postgre a números.
    return data.budgets.map((budget: Budget) => ({
        ...budget,
        monthly_limit: Number(budget.monthly_limit),
        spent: Number(budget.spent),
        remaining: Number(budget.remaining),
        percentage_used: Number(budget.percentage_used)
    }))
}

// Crear un nuevo presupuesto.
export async function createBudget(budget: BudgetData): Promise<void> {
    const response = await fetch(`${API_URL}/budgets`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(budget)
    })

    if (!response.ok) {
        throw new Error('Error al crear el presupuesto.')
    }
}

// Modificar el límite mensual de un presupuesto.
export async function updateBudget(
    id: number,
    monthly_limit: number
): Promise<void> {
    const response = await fetch(`${API_URL}/budgets/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ monthly_limit })
    })

    if (!response.ok) {
        throw new Error('Error al actualizar el presupuesto.')
    }
}

// Eliminar un presupuesto.
export async function deleteBudget(id: number): Promise<void> {
    const response = await fetch(`${API_URL}/budgets/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
    })

    if (!response.ok) {
        throw new Error('Error al eliminar el presupuesto.')
    }
}