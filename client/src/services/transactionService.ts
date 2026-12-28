// Importamos el cliente común de la API.
import { apiRequest } from '@/services/apiClient'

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

// Consultamos todas las transacciones.
export async function getTransactions(): Promise<Transaction[]> {
    const data = await apiRequest<{ transaction: Transaction[] }>(
        '/transactions',
        'No se pudieron obtener las transacciones.'
    )

    // Comprobamos que la respuesta contiene un array de transacciones.
    if (!Array.isArray(data?.transaction)) {
        throw new Error('La API no ha devuelto una lista de transacciones válida.')
    }

    // Convertimos los importes a números para evitar errores en los cálculos.
    return data.transaction.map((transaction) => ({
        ...transaction,
        amount: Number(transaction.amount)
    }))
}

// Creamos una nueva transacción.
export async function createTransaction(data: TransactionData): Promise<Transaction> {
    const result = await apiRequest<{ transaction: Transaction }>(
        '/transactions',
        'No se pudo crear la transacción.',
        { method: 'POST', body: data }
    )

    return result.transaction
}

// Actualizamos una transacción existente.
export async function updateTransaction(
    id: number,
    data: TransactionData,
): Promise<Transaction> {
    const result = await apiRequest<{ transaction: Transaction }>(
        `/transactions/${id}`,
        'No se pudo actualizar la transacción.',
        { method: 'PUT', body: data }
    )

    return result.transaction
}

// Eliminamos una transacción.
export async function deleteTransaction(id: number): Promise<void> {
    await apiRequest(`/transactions/${id}`, 'No se pudo eliminar la transacción.', {
        method: 'DELETE'
    })
}
