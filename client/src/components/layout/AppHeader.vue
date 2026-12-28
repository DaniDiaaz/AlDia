<script setup lang="ts">
import { ref } from 'vue'

// Importamos la lógica compartida de los temas.
import { useTheme } from '@/composables/useTheme'

// Importamos el sistema de autenticación.
import { useAuth } from '@/composables/useAuth'

// Emitimos el evento para abrir o cerrar el menú móvil.
const emit = defineEmits<{
  'toggle-menu': []
}>()

// Recuperamos el estado y la función para cambiar el tema.
const { isDark, toggleTheme } = useTheme()

// Recuperamos el estado y las funciones de autenticación.
const { isAdmin, login, logout } = useAuth()

// Controlamos la visibilidad del formulario de inicio de sesión.
const showLogin = ref(false)

// Guardamos la contraseña introducida.
const password = ref('')

// Controlamos el estado de carga del inicio de sesión.
const isLoading = ref(false)

// Guardamos los posibles errores de autenticación.
const loginError = ref('')

// Obtenemos la fecha actual con formato español.
const currentDate = new Intl.DateTimeFormat('es-ES', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
}).format(new Date())

// Abrimos el formulario de inicio de sesión.
function openLogin(): void {
  password.value = ''
  loginError.value = ''
  showLogin.value = true
}

// Cerramos el formulario de inicio de sesión.
function closeLogin(): void {
  showLogin.value = false
  password.value = ''
  loginError.value = ''
}

// Iniciamos sesión como admin.
async function handleLogin(): Promise<void> {
  // Limpiamos los errores anteriores.
  loginError.value = ''

  // Comprobamos que se haya introducido una contraseña.
  if (!password.value.trim()) {
    loginError.value = 'Introduce tu contraseña.'
    return
  }

  try {
    isLoading.value = true

    // Solicitamos el inicio de sesión.
    await login(password.value)

    // Cerramos el formulario si el acceso es correcto.
    closeLogin()
  } catch (error) {
    // Mostramos el error recibido del backend.
    loginError.value = error instanceof Error
      ? error.message
      : 'No se ha podido iniciar sesión.'
  } finally {
    isLoading.value = false
  }
}

// Cerramos la sesión de admin.
function handleLogout(): void {
  logout()
}

// Permitimos abrir el inicio de sesión desde el layout.
defineExpose({ openLogin })
</script>

<template>
  <!-- Cabecera superior de la aplicación -->
  <header class="app-header">

    <!-- Botón para abrir el menú en móviles -->
    <button class="menu-toggle" type="button" aria-label="Abrir menú de navegación" @click="emit('toggle-menu')">
      ☰
    </button>

    <!-- Fecha actual -->
    <div class="header-date">
      <span class="date-label">Hoy</span>
      <p>{{ currentDate }}</p>
    </div>

    <!-- Acciones disponibles en la cabecera -->
    <div class="header-actions">

      <!-- Botón que alterna entre el tema claro y el oscuro -->
      <button class="theme-button" type="button" :title="isDark ? 'Activar tema claro' : 'Activar tema oscuro'"
        :aria-label="isDark ? 'Activar tema claro' : 'Activar tema oscuro'" @click="toggleTheme">
        {{ isDark ? '☀️' : '🌙' }}
      </button>

      <!-- Información y controles de la cuenta -->
      <div class="user-profile">
        <div class="user-avatar">D</div>

        <div class="user-info">
          <span>{{ isAdmin ? 'Administrador' : 'Sesión cerrada' }}</span>

          <!-- Botón para iniciar sesión -->
          <button v-if="!isAdmin" class="auth-button login-button" type="button" @click="openLogin">
            <span class="auth-text-long">Iniciar sesión</span>
            <span class="auth-text-short">Entrar</span>
          </button>

          <!-- Botón para cerrar sesión -->
          <button v-else class="auth-button logout-button" type="button" @click="handleLogout">
            <span class="auth-text-long">Cerrar sesión</span>
            <span class="auth-text-short">Salir</span>
          </button>
        </div>
      </div>

    </div>
  </header>

  <!-- Ventana de inicio de sesión -->
  <div v-if="showLogin" class="login-overlay" @click.self="closeLogin">
    <section class="login-modal" role="dialog" aria-modal="true" aria-labelledby="login-title">
      <div class="login-header">
        <h2 id="login-title">Acceso de administrador</h2>

        <button class="close-button" type="button" aria-label="Cerrar" @click="closeLogin">
          ×
        </button>
      </div>

      <p class="login-description">
        Introduce tu contraseña para gestionar tus finanzas.
      </p>

      <form @submit.prevent="handleLogin">
        <label for="admin-password">Contraseña</label>

        <input id="admin-password" v-model="password" type="password" placeholder="Introduce tu contraseña"
          autocomplete="current-password" required autofocus />

        <!-- Mensaje de error -->
        <p v-if="loginError" class="login-error">
          {{ loginError }}
        </p>

        <div class="login-actions">
          <button class="cancel-button" type="button" @click="closeLogin">
            Cancelar
          </button>

          <button class="submit-button" type="submit" :disabled="isLoading">
            {{ isLoading ? 'Accediendo...' : 'Iniciar sesión' }}
          </button>
        </div>
      </form>
    </section>
  </div>
</template>

<style scoped>
/* Distribución general de la cabecera */
.app-header {
  min-height: 90px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 32px;
  background-color: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
}

/* Fecha actual */
.header-date {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.date-label {
  color: var(--color-text);
  font-size: 14px;
  font-weight: 600;
}

.header-date p {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 13px;
}

/* Agrupación de las acciones */
.header-actions {
  display: flex;
  align-items: center;
  gap: 22px;
}

/* Botón para cambiar el tema */
.theme-button {
  width: 38px;
  height: 38px;
  border: 1px solid var(--color-border);
  border-radius: 9px;
  background-color: var(--color-surface);
  cursor: pointer;
  font-size: 17px;
}

.theme-button:hover {
  background-color: var(--color-hover);
}

/* Información de la cuenta */
.user-profile {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text);
}

.user-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

/* Avatar ilustrativo */
.user-avatar {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background-color: #dcfce7;
  color: #15803d;
  font-weight: 700;
}

/* Botones de autenticación */
.auth-button {
  padding: 0;
  border: none;
  background: none;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  text-align: left;
}

.login-button {
  color: #16a36a;
}

.logout-button {
  color: var(--color-text-secondary);
}

.auth-button:hover {
  text-decoration: underline;
}

/* Texto abreviado, solo para móviles */
.auth-text-short {
  display: none;
}

/* Fondo de la ventana de inicio de sesión */
.login-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background-color: rgb(0 0 0 / 45%);
}

/* Ventana de inicio de sesión */
.login-modal {
  width: 100%;
  max-width: 420px;
  padding: 26px;
  border: 1px solid var(--color-border);
  border-radius: 14px;
  background-color: var(--color-surface);
  box-shadow: 0 15px 40px rgb(0 0 0 / 18%);
}

.login-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.login-header h2 {
  margin: 0;
  color: var(--color-text);
  font-size: 19px;
}

.close-button {
  border: none;
  background: none;
  color: var(--color-text-secondary);
  font-size: 26px;
  cursor: pointer;
}

.login-description {
  margin: 12px 0 22px;
  color: var(--color-text-secondary);
  font-size: 13px;
  line-height: 1.5;
}

.login-modal form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.login-modal label {
  color: var(--color-text);
  font-size: 13px;
  font-weight: 600;
}

.login-modal input {
  width: 100%;
  box-sizing: border-box;
  padding: 11px 12px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  outline: none;
  background-color: var(--color-surface);
  color: var(--color-text);
  font-size: 14px;
}

.login-modal input:focus {
  border-color: #16a36a;
}

.login-error {
  margin: 2px 0;
  color: #dc2626;
  font-size: 12px;
}

.login-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 12px;
}

.cancel-button,
.submit-button {
  padding: 10px 15px;
  border: none;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.cancel-button {
  background-color: var(--color-hover);
  color: var(--color-text);
}

.submit-button {
  background-color: #16a36a;
  color: white;
}

.submit-button:hover {
  background-color: #128456;
}

.submit-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* Adaptación para pantallas pequeñas */
@media (max-width: 600px) {
  .app-header {
    padding: 16px;
  }

  .header-actions {
    gap: 12px;
  }

  .user-profile {
    gap: 7px;
  }

  .user-info>span {
    font-size: 12px;
  }
}

/* Botón del menú móvil: oculto en escritorio */
.menu-toggle {
  display: none;
  width: 38px;
  height: 38px;
  border: 1px solid var(--color-border);
  border-radius: 9px;
  background-color: var(--color-surface);
  color: var(--color-text);
  font-size: 21px;
  cursor: pointer;
}

/* Adaptación de la cabecera para móviles */
@media (max-width: 768px) {
  .app-header {
    min-height: 75px;
    padding: 12px 16px;
    gap: 10px;
  }

  .menu-toggle {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .header-date {
    flex: 1;
    min-width: 0;
  }

  .header-date p {
    font-size: 11px;
  }

  .header-actions {
    gap: 10px;
  }

  .user-avatar {
    display: none;
  }

  .user-profile {
    font-size: 11px;
  }

  .user-info > span {
    font-size: 11px;
  }
}

/* Botones de la cabecera con tamaño táctil */
@media (max-width: 768px) {
  .theme-button,
  .menu-toggle {
    width: 44px;
    height: 44px;
    flex-shrink: 0;
  }

  .close-button {
    min-width: 44px;
  }

  /* El propio botón ya indica si la sesión está iniciada. */
  .user-info > span {
    display: none;
  }

  .auth-button {
    padding: 0 14px;
    border: 1px solid var(--color-border);
    border-radius: 9px;
    background-color: var(--color-surface);
    font-size: 13px;
    text-align: center;
    white-space: nowrap;
  }

  .auth-button:hover {
    text-decoration: none;
  }

  .login-button {
    border-color: #16a36a;
    background-color: #16a36a;
    color: white;
  }

  .logout-button {
    color: var(--color-text);
  }
}

/* En teléfonos abreviamos el texto para dejar sitio a la fecha. */
@media (max-width: 480px) {
  .auth-text-long {
    display: none;
  }

  .auth-text-short {
    display: inline;
  }
}
</style>
