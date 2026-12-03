// Definimos la estructura de una categoría recibida desde Postgre.
export interface Category {
    id: number
    name: string
    type: 'income' | 'expense'
    color: string
    icon: string | null
    parent_id: number | null
    parent_name: string | null
}

// Definimos los datos necesarios para crear una categoría.
export interface CreateCategoryData {
    name: string
    type: 'income' | 'expense'
    color: string
    icon: string | null
    parent_id: number | null
}

// Definimos la estructura de la respuesta de nuestra API.
interface CategoriesResponse {
    status: string
    total: number
    categories: Category[]
}

// Definimos la estructura de la respuesta al crear una categoría.
interface CreateCategoryResponse {
    status: string
    message: string
    category: Category
}

// Definimos la respuesta de la API al actualizar una categoría.
interface UpdateCategoryResponse {
    status: string
    message: string
    category: Category
}

// Dirección de nuestra API local.
const API_URL = 'http://localhost:4000/api'

// Obtenemos todas las categorías creadas en Postgre.
export async function getCategories(): Promise<Category[]> {
    // Realizamos la petición al backend.
    const response = await fetch(`${API_URL}/categories`)

    // Comprobamos si la petición ha devuelto un error.
    if (!response.ok) {
        throw new Error('No se pudieron obtener las categorías.')
    }

    // Convertimos la respuesta JSON al formato esperado.
    const data: CategoriesResponse = await response.json()

    // Devolvemos la lista de categorías.
    return data.categories
}

// Creamos una categoría o subcategoría en Postgre.
export async function createCategory(
    category: CreateCategoryData,
): Promise<Category> {
    // Enviamos los datos de la nueva categoría al backend.
    const response = await fetch(`${API_URL}/categories`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(category)
    })

    // Si el backend devuelve un error, recuperamos su mensaje.
    if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || 'No se pudo crear la categoría.')
    }

    // Convertimos la respuesta JSON al formato que devuelve el backend.
    const result = (await response.json()) as CreateCategoryResponse

    // Devolvemos la categoría recién creada.
    return result.category
}

// Actualizamos una categoría existente mediante nuestra API.
export async function updateCategory(
    id: number,
    category: CreateCategoryData,
): Promise<Category> {
    const response = await fetch(`${API_URL}/categories/${id}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(category),
    })

    // Si la API devuelve un error, mostramos el mensaje recibido.
    if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || 'No se pudo actualizar la categoría.')
    }

    // Devolvemos la categoría actualizada.
    const result = (await response.json()) as UpdateCategoryResponse
    return result.category
}

// Eliminamos una categoría a través de nuestra API.
export async function deleteCategory(id: number): Promise<void> {
    const response = await fetch(`${API_URL}/categories/${id}`, {
        method: 'DELETE',
    })

    // Si la API devuelve un error, mostramos un mensaje.
    if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || 'No se pudo eliminar la categoría.')
    }
}
