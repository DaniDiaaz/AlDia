import { ref } from 'vue'

// Obtenemos la dirección del backend desde las variables de entorno.
// Si no está definida, utilizamos la dirección local por defecto.
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api'

// Clave con la que guardamos el token durante la sesión del navegador.
const TOKEN_KEY = 'finance_admin_token'

// Estado de la sesión compartido por toda la app.
export const isAdmin = ref(Boolean(sessionStorage.getItem(TOKEN_KEY)))

// Guardamos el token e iniciamos la sesión.
export function saveToken(token: string): void {
    sessionStorage.setItem(TOKEN_KEY, token)
    isAdmin.value = true
}

// Eliminamos el token y cerramos la sesión.
export function clearToken(): void {
    sessionStorage.removeItem(TOKEN_KEY)
    isAdmin.value = false
}

// Realizamos una petición autenticada. Si falla, lanzamos el mensaje que devuelve el backend.
export async function apiRequest<T>(
    path: string,
    errorMessage: string,
    options: { method?: string; body?: unknown } = {}
): Promise<T> {
    const token = sessionStorage.getItem(TOKEN_KEY)

    const response = await fetch(`${API_URL}${path}`, {
        method: options.method ?? 'GET',
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: options.body === undefined ? undefined : JSON.stringify(options.body)
    })

    // La respuesta puede no ser JSON si falla el servidor o el proxy.
    const data = await response.json().catch(() => null)

    if (!response.ok) {
        // Si la sesión ha caducado, la cerramos. Ignoramos respuestas de una sesión anterior.
        if (response.status === 401 && token === sessionStorage.getItem(TOKEN_KEY)) {
            clearToken()
        }

        throw new Error(data?.message || errorMessage)
    }

    return data as T
}
