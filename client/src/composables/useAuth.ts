// Importamos ref para mantener el estado de autenticación.
import { ref } from 'vue'

// Importamos las funciones de servicio de autenticación.
import {
    login as loginRequest,
    logout as logoutRequest
} from '@/services/authService'

// Recuperamos el estado de admin de la sesión actual.
const isAdmin = ref(
    Boolean(sessionStorage.getItem('finance_admin_token'))
)

// Iniciamos sesión como admin.
async function login(password: string): Promise<void> {
    // Solicitamos el token al backend.
    const token = await loginRequest(password)

    // Guardamos el token durante la sesión del navegador.
    sessionStorage.setItem('finance_admin_token', token)

    // Activamos el modo admin.
    isAdmin.value = true
}

// Cerramos la sesión de admin.
function logout(): void {
    // Eliminamos el token del navegador.
    logoutRequest()

    // Desactivamos el modo admin.
    isAdmin.value = false
}

// Compartimos el estado y las funciones con toda la app.
export function useAuth() {
    return {
        isAdmin,
        login,
        logout
    }
}

