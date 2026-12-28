// Importamos el cliente común de la API.
import { API_URL, apiRequest, saveToken } from '@/services/apiClient'

// Definimos la respuesta de las operaciones de autenticación.
interface AuthResponse {
    status: string
    message: string
    token: string
}

// Iniciamos sesión como admin.
export async function login(password: string): Promise<string> {
    // Enviamos la contraseña al backend.
    const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ password })
    })

    // Obtenemos la respuesta del servidor.
    const data = await response.json().catch(() => null) as AuthResponse | null

    // Comprobamos si las credenciales son correctas o ha ocurrido un error.
    if (!response.ok || !data?.token) {
        throw new Error(data?.message || 'No se ha podido iniciar sesión.')
    }

    // Devolvemos el token de admin.
    return data.token
}

// Cambiamos la contraseña de admin.
export async function changePassword(
    currentPassword: string,
    newPassword: string
): Promise<void> {
    const data = await apiRequest<AuthResponse>(
        '/auth/change-password',
        'No se ha podido cambiar la contraseña.',
        { method: 'POST', body: { currentPassword, newPassword } }
    )

    // El cambio anula las sesiones anteriores, así que guardamos el token nuevo.
    saveToken(data.token)
}
