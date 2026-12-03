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

// Dirección base de nuestra API.
const API_URL = 'http://localhost:4000/api'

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
        headers: { 'Content-Type': 'application/json' },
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
        headers: { 'Content-Type': 'application/json' },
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
    })

    if (!response.ok) {
        throw new Error('No se pudo eliminar la transacción.')
    }
}