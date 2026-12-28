// Importamos el cliente común de la API.
import { apiRequest } from '@/services/apiClient'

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

// Obtenemos todas las categorías creadas en Postgre.
export async function getCategories(): Promise<Category[]> {
    const data = await apiRequest<CategoriesResponse>(
        '/categories',
        'No se pudieron obtener las categorías.'
    )

    // Devolvemos la lista de categorías.
    return data.categories
}

// Creamos una categoría o subcategoría en Postgre.
export async function createCategory(
    category: CreateCategoryData,
): Promise<Category> {
    const result = await apiRequest<CreateCategoryResponse>(
        '/categories',
        'No se pudo crear la categoría.',
        { method: 'POST', body: category }
    )

    // Devolvemos la categoría recién creada.
    return result.category
}

// Actualizamos una categoría existente mediante nuestra API.
export async function updateCategory(
    id: number,
    category: CreateCategoryData,
): Promise<Category> {
    const result = await apiRequest<UpdateCategoryResponse>(
        `/categories/${id}`,
        'No se pudo actualizar la categoría.',
        { method: 'PUT', body: category }
    )

    // Devolvemos la categoría actualizada.
    return result.category
}

// Eliminamos una categoría a través de nuestra API.
export async function deleteCategory(id: number): Promise<void> {
    await apiRequest(`/categories/${id}`, 'No se pudo eliminar la categoría.', {
        method: 'DELETE'
    })
}
