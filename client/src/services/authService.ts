// Obtenemos la dirección del backend desde las variables de entorno.
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api'

// Definimos la respuesta que devuelve el backend al iniciar sesión.
interface LoginResponse {
    status: string
    message: string
    token: string
}

// Definimos la respuesta de las operaciones de autenticación.
interface AuthResponse {
    status: string
    message: string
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
    const data = await response.json()

    // Comprobamos si las credenciales son correctas o ha ocurrido un error.
    if (!response.ok) {
        throw new Error(data.message || 'No se ha podido iniciar sesión.')
    }

    // Devolvemos el token de admin.
    return (data as LoginResponse).token
}

// Cambiamos la contraseña de admin.
export async function changePassword(
    currentPassword: string,
    newPassword: string
): Promise<void> {
    // Obtenemos el token de admin.
    const token = getAdminToken()

    // Comprobamos que existe una sesión iniciada.
    if (!token) {
        throw new Error('Debes iniciar sesión como administrador.')
    }

    // Enviamos las contraseñas al backend.
    const response = await fetch(`${API_URL}/auth/change-password`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
            currentPassword,
            newPassword
        })
    })

    // Obtenemos la respuesta del servidor.
    const data = await response.json() as AuthResponse

    // Comprobamos si el cambio se ha realizado correctamente.
    if (!response.ok) {
        throw new Error(data.message || 'No se ha podido cambiar la contraseña.')
    }
}

// Cerramos la sesión eliminando el token del navegador.
export function logout(): void {
    sessionStorage.removeItem('finance_admin_token')
}

// Comprobamos si existe un token de admin.
export function isAdmin(): boolean {
    return Boolean(sessionStorage.getItem('finance_admin_token'))
}

// Obtenemos el token de admin.
export function getAdminToken(): string | null {
    return sessionStorage.getItem('finance_admin_token')
}