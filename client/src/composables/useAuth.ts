// Importamos la función de inicio de sesión.
import { login as loginRequest } from '@/services/authService'

// Importamos el estado compartido de la sesión.
import { clearToken, isAdmin, saveToken } from '@/services/apiClient'

// Iniciamos sesión como admin.
async function login(password: string): Promise<void> {
    // Solicitamos el token al backend y lo guardamos durante la sesión del navegador.
    saveToken(await loginRequest(password))
}

// Cerramos la sesión de admin.
function logout(): void {
    clearToken()
}

// Compartimos el estado y las funciones con toda la app.
export function useAuth() {
    return {
        isAdmin,
        login,
        logout
    }
}
