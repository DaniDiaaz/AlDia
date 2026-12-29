<script setup lang="ts">
import { ref } from 'vue'
import { useTheme } from '@/composables/useTheme'
import { useAuth } from '@/composables/useAuth'
import { changePassword } from '@/services/authService'
import { downloadBackup, downloadTransactions } from '@/services/exportService'

// Recuperamos las preferencias de apariencia.
const { isDark, toggleTheme } = useTheme()

// Recuperamos el estado de autenticación.
const { isAdmin, logout } = useAuth()

// Campos del formulario de cambio de contraseña.
const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')

// Estados de carga y mensajes.
const isChangingPassword = ref(false)
const successMessage = ref('')
const errorMessage = ref('')

// Estados de la exportación de datos.
const isExporting = ref(false)
const exportError = ref('')

// Descargamos los datos en el formato elegido.
async function handleExport(download: () => Promise<void>): Promise<void> {
  if (isExporting.value) return

  isExporting.value = true
  exportError.value = ''

  try {
    await download()
  } catch (error) {
    exportError.value = error instanceof Error
      ? error.message
      : 'No se han podido exportar los datos.'
  } finally {
    isExporting.value = false
  }
}

// Cambiamos la contraseña del admin.
async function handleChangePassword(): Promise<void> {
  // Limpiamos los mensajes anteriores.
  successMessage.value = ''
  errorMessage.value = ''

  // Comprobamos que los campos estén completos.
  if (!currentPassword.value || !newPassword.value || !confirmPassword.value) {
    errorMessage.value = 'Debes completar todos los campos.'
    return
  }

  // Comprobamos que la nueva contraseña tenga 8 caracteres.
  if (newPassword.value.length < 8) {
    errorMessage.value = 'La nueva contraseña debe tener al menos 8 caracteres.'
    return
  }

  // Comprobamos que las contraseñas nuevas coincidan.
  if (newPassword.value !== confirmPassword.value) {
    errorMessage.value = 'Las nuevas contraseñas no coinciden.'
    return
  }

  // Evitamos enviar varias peticiones simultáneamente.
  isChangingPassword.value = true

  try {
    // Solicitamos el cambio de contraseña al backend.
    await changePassword(
      currentPassword.value,
      newPassword.value
    )

    // Mostramos el mensaje de confirmación.
    successMessage.value = 'La contraseña se ha cambiado correctamente.'

    // Limpiamos los campos del formulario.
    currentPassword.value = ''
    newPassword.value = ''
    confirmPassword.value = ''
  } catch (error) {
    // Mostramos el error recibido del backend.
    errorMessage.value = error instanceof Error
      ? error.message
      : 'No se ha podido cambiar la contraseña.'
  } finally {
    // Finalizamos el estado de carga.
    isChangingPassword.value = false
  }
}
</script>

<template>
  <main class="settings-page">
    <!-- Cabecera de la página -->
    <header class="page-header">
      <div>
        <h1>Configuración</h1>
        <p>Personaliza las preferencias de AlDía.</p>
      </div>
    </header>

    <!-- Preferencias de apariencia -->
    <section class="settings-section">
      <div class="section-header">
        <h2>Apariencia</h2>
        <p>Personaliza el aspecto visual de la aplicación.</p>
      </div>

      <div class="settings-card">
        <div class="setting-information">
          <div class="setting-icon">🎨</div>
          <div>
            <h3>Tema de la aplicación</h3>
            <p>
              Actualmente estás utilizando el tema
              {{ isDark ? 'oscuro' : 'claro' }}.
            </p>
          </div>
        </div>

        <button class="secondary-button" @click="toggleTheme">
          {{ isDark ? 'Activar tema claro' : 'Activar tema oscuro' }}
        </button>
      </div>
    </section>

    <!-- Información de la cuenta -->
    <section class="settings-section">
      <div class="section-header">
        <h2>Cuenta</h2>
        <p>Información sobre tu sesión actual.</p>
      </div>

      <div class="settings-card">
        <div class="setting-information">
          <div class="setting-icon">👤</div>
          <div>
            <h3>Tipo de acceso</h3>
            <p>
              {{ isAdmin ? 'Administrador' : 'Visitante' }}
            </p>
          </div>
        </div>

        <span
          class="status-badge"
          :class="isAdmin ? 'admin-status' : 'visitor-status'"
        >
          {{ isAdmin ? 'Administrador' : 'Solo lectura' }}
        </span>
      </div>

      <!-- Cambio de contraseña solamente para administradores -->
      <div v-if="isAdmin" class="settings-card password-card">
        <div class="password-header">
          <div class="setting-information">
            <div class="setting-icon">🔑</div>
            <div>
              <h3>Cambiar contraseña</h3>
              <p>Actualiza la contraseña de tu cuenta de administrador.</p>
            </div>
          </div>
        </div>

        <form class="password-form" @submit.prevent="handleChangePassword">
          <div class="form-group">
            <label for="current-password">Contraseña actual</label>
            <input
              id="current-password"
              v-model="currentPassword"
              type="password"
              autocomplete="current-password"
              placeholder="Introduce tu contraseña actual"
              required
            />
          </div>

          <div class="form-group">
            <label for="new-password">Nueva contraseña</label>
            <input
              id="new-password"
              v-model="newPassword"
              type="password"
              autocomplete="new-password"
              placeholder="Mínimo 8 caracteres"
              minlength="8"
              required
            />
          </div>

          <div class="form-group">
            <label for="confirm-password">Confirmar nueva contraseña</label>
            <input
              id="confirm-password"
              v-model="confirmPassword"
              type="password"
              autocomplete="new-password"
              placeholder="Repite la nueva contraseña"
              minlength="8"
              required
            />
          </div>

          <!-- Mensajes del cambio de contraseña -->
          <p v-if="successMessage" class="form-message success-message">
            {{ successMessage }}
          </p>

          <p v-if="errorMessage" class="form-message error-message">
            {{ errorMessage }}
          </p>

          <button
            class="primary-button"
            type="submit"
            :disabled="isChangingPassword"
          >
            {{ isChangingPassword ? 'Cambiando contraseña...' : 'Cambiar contraseña' }}
          </button>
        </form>
      </div>

      <!-- Cerrar sesión solamente para administradores -->
      <div v-if="isAdmin" class="settings-card">
        <div class="setting-information">
          <div class="setting-icon">🔒</div>
          <div>
            <h3>Sesión de administrador</h3>
            <p>Cierra tu sesión en este navegador.</p>
          </div>
        </div>

        <button class="danger-button" @click="logout">
          Cerrar sesión
        </button>
      </div>
    </section>

    <!-- Exportación de los datos -->
    <section v-if="isAdmin" class="settings-section">
      <div class="section-header">
        <h2>Tus datos</h2>
        <p>Descarga tu información. Los archivos no van cifrados: guárdalos en un lugar seguro.</p>
      </div>

      <div class="settings-card">
        <div class="setting-information">
          <div class="setting-icon">📊</div>
          <div>
            <h3>Movimientos para Excel</h3>
            <p>Todos tus ingresos y gastos en un archivo CSV.</p>
          </div>
        </div>

        <button
          class="secondary-button export-button"
          type="button"
          :disabled="isExporting"
          @click="handleExport(downloadTransactions)"
        >
          Descargar CSV
        </button>
      </div>

      <div class="settings-card">
        <div class="setting-information">
          <div class="setting-icon">💾</div>
          <div>
            <h3>Copia de seguridad</h3>
            <p>Categorías, movimientos y presupuestos, para poder recuperarlos si los pierdes.</p>
          </div>
        </div>

        <button
          class="secondary-button export-button"
          type="button"
          :disabled="isExporting"
          @click="handleExport(downloadBackup)"
        >
          Descargar copia
        </button>
      </div>

      <p v-if="exportError" class="form-message error-message" role="alert">
        {{ exportError }}
      </p>
    </section>

    <!-- Información de la aplicación -->
    <section class="settings-section">
      <div class="section-header">
        <h2>Aplicación</h2>
        <p>Información general de AlDía.</p>
      </div>

      <div class="settings-card">
        <div class="setting-information">
          <div class="setting-icon">💰</div>
          <div>
            <h3>AlDía</h3>
            <p>Aplicación de gestión de finanzas personales.</p>
          </div>
        </div>

        <span class="version-label">Versión 1.0.0</span>
      </div>
    </section>
  </main>
</template>

<style scoped>
/* Contenedor principal */

/* Contenedor principal */
.settings-page {
  width: 100%;
  max-width: 1100px;
  margin: 0 auto;
  padding: 32px;
  box-sizing: border-box;
}

/* Cabecera */
.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 24px;
}

.page-header h1 {
  margin: 0 0 8px;
  color: var(--color-text);
  font-size: 22px;
  font-weight: 600;
}

.page-header p {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 14px;
}

/* Secciones */
.settings-section {
  margin-bottom: 32px;
}

.section-header {
  margin-bottom: 14px;
}

.section-header h2 {
  margin: 0 0 5px;
  color: var(--color-text);
  font-size: 18px;
}

.section-header p {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 13px;
}


/* Tarjetas de configuración */
.settings-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  min-width: 0;
  padding: 24px;
  margin-bottom: 16px;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
}

/* Información de cada tarjeta */
.setting-information {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.setting-icon {
  width: 42px;
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background-color: var(--color-hover);
  border-radius: 10px;
  font-size: 19px;
}

.setting-information h3 {
  margin: 0 0 8px;
  color: var(--color-text);
  font-size: 14px;
  font-weight: 600;
}

.setting-information p {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 13px;
}

/* Formulario de cambio de contraseña */
.password-card {
  align-items: stretch;
  flex-direction: column;
  gap: 20px;
}

.password-header {
  width: 100%;
}

.password-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  max-width: 550px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.form-group label {
  color: var(--color-text);
  font-size: 13px;
  font-weight: 600;
}

.form-group input {
  width: 100%;
  box-sizing: border-box;
  padding: 11px 12px;
  background-color: var(--color-background);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  color: var(--color-text);
  font-family: inherit;
  font-size: 13px;
  outline: none;
}

.form-group input:focus {
  border-color: #16a36a;
}

.form-message {
  margin: 0;
  padding: 11px 12px;
  border-radius: 8px;
  font-size: 13px;
}

.success-message {
  background-color: #dcfce7;
  color: #15803d;
}

.error-message {
  background-color: #fee2e2;
  color: #b91c1c;
}

/* Botones */
.secondary-button,
.danger-button,
.primary-button {
  padding: 9px 14px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.2s ease;
}

.secondary-button {
  background-color: var(--color-hover);
  color: var(--color-text);
}

.secondary-button:hover {
  background-color: var(--color-border);
}

.export-button {
  flex-shrink: 0;
}

.export-button:disabled {
  opacity: 0.6;
  cursor: wait;
}

.danger-button {
  background-color: #dc3545;
  border-color: #dc3545;
  color: #ffffff;
}

.danger-button:hover {
  background-color: #bb2d3b;
}

.primary-button {
  align-self: flex-start;
  background-color: #16a36a;
  border-color: #16a36a;
  color: #ffffff;
}

.primary-button:hover:not(:disabled) {
  background-color: #128456;
}

.primary-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* Etiquetas */
.status-badge {
  padding: 6px 10px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.admin-status {
  background-color: #dcfce7;
  color: #15803d;
}

.visitor-status {
  background-color: var(--color-hover);
  color: var(--color-text-secondary);
}

.version-label {
  color: var(--color-text-secondary);
  font-size: 13px;
}

/* Adaptación a pantallas pequeñas */
@media (max-width: 650px) {
  .settings-card {
    align-items: flex-start;
    flex-direction: column;
  }

  .settings-card button {
    width: 100%;
  }

  .primary-button {
    align-self: stretch;
  }
}

@media (max-width: 650px) {
  .settings-page {
    padding: 20px;
  }
}

</style>