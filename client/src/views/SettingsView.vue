<script setup lang="ts">
import { useTheme } from '@/composables/useTheme'
import { useAuth } from '@/composables/useAuth'

// Recuperamos las preferencias de apariencia.
const { isDark, toggleTheme } = useTheme()

// Recuperamos el estado de autenticación.
const { isAdmin, logout } = useAuth()
</script>

<template>
  <main class="settings-page">
    <!-- Cabecera de la página -->
    <header class="page-header">
      <div>
        <h1>Configuración</h1>
        <p>Personaliza las preferencias de FINANCE.</p>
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

      <!-- Cerrar sesión solamente para administradores -->
      <div v-if="isAdmin" class="settings-card">
        <div class="setting-information">
          <div class="setting-icon">🔒</div>
          <div>
            <h3>Sesión de administrador</h3>
            <p>Cierra tu sesión y vuelve al modo visitante.</p>
          </div>
        </div>

        <button class="danger-button" @click="logout">
          Cerrar sesión
        </button>
      </div>
    </section>

    <!-- Información de la aplicación -->
    <section class="settings-section">
      <div class="section-header">
        <h2>Aplicación</h2>
        <p>Información general de FINANCE.</p>
      </div>

      <div class="settings-card">
        <div class="setting-information">
          <div class="setting-icon">💰</div>
          <div>
            <h3>FINANCE</h3>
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
.settings-page {
  width: 100%;
  max-width: 1100px;
  margin: 0 auto;
}

/* Cabecera */
.page-header {
  margin-bottom: 32px;
}

.page-header h1 {
  margin: 0 0 8px;
  color: var(--color-text);
  font-size: 28px;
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

/* Tarjetas */
.settings-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 20px;
  margin-bottom: 12px;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
}

.setting-information {
  display: flex;
  align-items: center;
  gap: 14px;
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
  margin: 0 0 5px;
  color: var(--color-text);
  font-size: 14px;
}

.setting-information p {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 13px;
}

/* Botones */
.secondary-button,
.danger-button {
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

.danger-button {
  background-color: #dc3545;
  border-color: #dc3545;
  color: #ffffff;
}

.danger-button:hover {
  background-color: #bb2d3b;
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
}
</style>