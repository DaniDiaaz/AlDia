import { ref } from 'vue'

// Obtenemos la dirección del backend desde las variables de entorno. Si no está definida,
// utilizamos el mismo dominio en producción (Vercel) y la dirección local en desarrollo.
export const API_URL = import.meta.env.VITE_API_URL
    || (import.meta.env.PROD ? '/api' : 'http://localhost:4000/api')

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

// Opciones de una petición a la API.
interface RequestOptions {
    method?: string
    body?: unknown
}

// Realizamos una petición autenticada. Si falla, lanzamos el mensaje que devuelve el backend.
async function sendRequest(
    path: string,
    errorMessage: string,
    options: RequestOptions = {}
): Promise<Response> {
    const token = sessionStorage.getItem(TOKEN_KEY)

    const response = await fetch(`${API_URL}${path}`, {
        method: options.method ?? 'GET',
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: options.body === undefined ? undefined : JSON.stringify(options.body)
    })

    if (!response.ok) {
        // La respuesta puede no ser JSON si falla el servidor o el proxy.
        const data = await response.json().catch(() => null)

        // Si la sesión ha caducado, la cerramos. Ignoramos respuestas de una sesión anterior.
        if (response.status === 401 && token === sessionStorage.getItem(TOKEN_KEY)) {
            clearToken()
        }

        throw new Error(data?.message || errorMessage)
    }

    return response
}

// Realizamos una petición que devuelve datos en JSON.
export async function apiRequest<T>(
    path: string,
    errorMessage: string,
    options?: RequestOptions
): Promise<T> {
    const response = await sendRequest(path, errorMessage, options)

    return await response.json().catch(() => null) as T
}

// Realizamos una petición que devuelve un archivo.
export async function apiDownload(path: string, errorMessage: string): Promise<Blob> {
    const response = await sendRequest(path, errorMessage)

    return response.blob()
}
