import { ref } from 'vue';

// Clave con la que guardaremos la preferencia del usuario.
const THEME_STORAGE_KEY = 'finance-theme'

// Recuperamos el tema guardado. Si no existe, utilizamos el tema claro.
const savedTheme = localStorage.getItem(THEME_STORAGE_KEY)

// Estado reactivo compartido por toda la app.
const isDark = ref(savedTheme === 'dark')

// Aplicamos el tema al elemento HTML principal.
function applyTheme(): void {
    // Guardamos el tema como atributo del elemento <html>.
    document.documentElement.setAttribute(
        'data-theme',
        isDark.value ? 'dark' : 'light',
    )

    // Conservamos la preferencia para futuras visitas.
    localStorage.setItem(
        THEME_STORAGE_KEY,
        isDark.value ? 'dark' : 'ligth',
    )
}

// Cambiamos entre el tema claro y oscuro.
function toggleTheme(): void {
    isDark.value = !isDark.value

    // Aplicamos inmediatamente el nuevo tema.
    applyTheme()
}

// Aplicamos el tema guardado al iniciar la aplicación.
applyTheme()

// Exportamos el estado y la función para utilizarlos en otros componentes.
export function useTheme() {
    return {
        isDark,
        toggleTheme,
    }
}