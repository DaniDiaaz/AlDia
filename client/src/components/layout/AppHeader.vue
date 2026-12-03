<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

// Importamos la lógica compartida de los temas.
import { useTheme } from '@/composables/useTheme';

// Obtenemos la ruta actual para identificar la ruta seleccionada.
const route = useRoute()

// Recuperamos el estado y la función para cambiar el tema.
const { isDark, toggleTheme } = useTheme()

// Relacionamos cada nombre de ruta con el título que aparecerá en la cabecera.
const pageTitles: Record<string, string> = {
    dashboard: 'Dashboard',
    transactions: 'Transacciones',
}

// Calculamos el título automáticamente cuando cambia la ruta.
const pageTitle = computed(() => {
    return pageTitles[route.name as string] ?? 'FINANCE'
})

// Obtenemos la fecha actual con formato español.
const currentDate = new Intl.DateTimeFormat('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
}).format(new Date())
</script>

<template>
  <!-- Cabecera superior de la aplicación -->
  <header class="app-header">

    <!-- Información de la página actual -->
    <div class="header-page">
      <h1>{{ pageTitle }}</h1>
      <p>{{ currentDate }}</p>
    </div>

    <!-- Acciones disponibles en la cabecera -->
    <div class="header-actions">

      <!-- Botón que alterna entre el tema claro y el oscuro -->
      <button
        class="theme-button"
        type="button"
        :title="isDark ? 'Activar tema claro' : 'Activar tema oscuro'"
        :aria-label="isDark ? 'Activar tema claro' : 'Activar tema oscuro'"
        @click="toggleTheme"
      >
        {{ isDark ? '☀️' : '🌙' }}
      </button>

      <!-- Información de la cuenta -->
      <div class="user-profile">
        <div class="user-avatar">D</div>
        <span>Mi cuenta</span>
      </div>

    </div>
  </header>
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

/* Título y fecha de la página */
.header-page h1 {
  margin: 0 0 5px;
  font-size: 22px;
  font-weight: 700;
  color: var(--color-text);
}

.header-page p {
  margin: 0;
  font-size: 13px;
  color: var(--color-text-secondary);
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

/* Efecto visual al pasar el ratón */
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
</style>