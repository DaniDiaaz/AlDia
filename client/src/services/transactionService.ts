// Definimos los tipos de transacción permitidos.
export type TransactionType = 'income' | 'expense'

// Definimos la estructura de una transacción recibida de la API.
export interface Transaction {
    id: number
    type: TransactionType
    description: string
    amount: number
    category_id: number
    transaction_date: string
    category_name: string
    category_color: string
    category_icon: string | null
    category_parent_id: number | null
}

// Definimos los datos necesarios para crear o editar una transacción.
export interface TransactionData {
    type: TransactionType
    description: string
    amount: number
    category_id: number
    transaction_date: string
}

// Obtenemos la dirección del backend desde las variables de entorno.
// Si no está definida, utilizamos la dirección local por defecto.
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api'

// Obtenemos el token de admin guardado en la sesión.
function getAuthHeaders(): HeadersInit {
    const token = sessionStorage.getItem('finance_admin_token')

    return {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
    }
}

// Consultamos todas las transacciones.
export async function getTransactions(): Promise<Transaction[]> {
    const response = await fetch(`${API_URL}/transactions`)

    if (!response.ok) {
        throw new Error('No se pudieron obtener las transacciones.')
    }

    const data = await response.json()
    // Mostramos la respuesta completa del servidor.
    console.log('Respuesta completa del backend:', JSON.stringify(data, null, 2))

    // Comprobamos que la respuesta contiene un array de transacciones.
    if (!Array.isArray(data.transaction)) {
        console.error('Respuesta inesperada de la API:', data)
        throw new Error('La API no ha devuelto una lista de transacciones válida.')
    }

    // Convertimos los importes a números para evitar errores en los cálculos.
    return data.transaction.map((transaction: Transaction) => ({
        ...transaction,
        amount: Number(transaction.amount)
    }))
}

// Creamos una nueva transacción.
export async function createTransaction(data: TransactionData): Promise<Transaction> {
    const response = await fetch(`${API_URL}/transactions`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(data),
    })

    if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || 'No se pudo crear la transacción.')
    }

    const result = await response.json()

    return result.transaction
}

// Actualizamos una transacción existente.
export async function updateTransaction(
    id: number,
    data: TransactionData,
): Promise<Transaction> {
    const response = await fetch(`${API_URL}/transactions/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(data),
    })

    if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || 'No se pudo actualizar la transacción.')
    }

    const result = await response.json()

    return result.transaction
}

// Eliminamos una trnsacción.
export async function deleteTransaction(id: number): Promise<void> {
    const response = await fetch(`${API_URL}/transactions/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
    })

    if (!response.ok) {
        throw new Error('No se pudo eliminar la transacción.')
    }
}