<script setup lang="ts">
import { ref } from 'vue'

// Importamos los componentes que forman la estructura principal.
import AppSidebar from './AppSidebar.vue'
import AppHeader from './AppHeader.vue'

// Importamos el estado de la sesión.
import { useAuth } from '@/composables/useAuth'

// Las páginas solo se muestran con la sesión iniciada.
const { isAdmin } = useAuth()

// Accedemos a la cabecera para abrir su ventana de inicio de sesión.
const header = ref<InstanceType<typeof AppHeader> | null>(null)

// Comprobamos si el menú móvil está abierto.
const isMobileMenuOpen = ref(false)

// Abrimos o cerramos el menú móvil.
function toggleMobileMenu(): void {
  isMobileMenuOpen.value = !isMobileMenuOpen.value
}

// Cerramos el menú móvil.
function closeMobileMenu(): void {
  isMobileMenuOpen.value = false
}
</script>

<template>
  <!-- Contenedor general de toda la aplicación -->
  <div class="app-layout">

    <!-- Navegación lateral -->
    <AppSidebar
      :is-open="isMobileMenuOpen"
      @close="closeMobileMenu"
    />

    <!-- Fondo que aparece detrás del menú móvil -->
    <div
      v-if="isMobileMenuOpen"
      class="mobile-menu-overlay"
      @click="closeMobileMenu"
    ></div>

    <!-- Zona principal de contenido -->
    <div class="main-content">

      <!-- Cabecera superior -->
      <AppHeader ref="header" @toggle-menu="toggleMobileMenu" />

      <!-- Aquí se muestran las diferentes páginas -->
      <main class="page-content">
        <RouterView v-if="isAdmin" />

        <!-- Aviso cuando no hay sesión o ha caducado -->
        <section v-else class="locked-panel">
          <h2>Inicia sesión para ver tus finanzas</h2>
          <p>Tus datos solo están disponibles con la sesión iniciada.</p>
          <button type="button" class="locked-button" @click="header?.openLogin()">
            Iniciar sesión
          </button>
        </section>
      </main>

    </div>
  </div>
</template>

<style>
/* Evitamos diferencias de dimensiones entre elementos */
* {
  box-sizing: border-box;
}

/* Colores generales del tema claro */
:root {
  color-scheme: light;

  --color-background: #f8fafc;
  --color-surface: #ffffff;
  --color-text: #17243a;
  --color-text-secondary: #64748b;
  --color-border: #e2e8f0;
  --color-hover: #f1f5f9;

  /* Colores específicos del menú lateral */
  --sidebar-background: #ffffff;
  --sidebar-text: #334155;
  --sidebar-muted: #64748b;
  --sidebar-hover: #f1f5f9;
  --sidebar-active: #dcfce7;
  --sidebar-active-text: #15803d;
}

/* Colores generales del tema oscuro */
:root[data-theme='dark'] {
  color-scheme: dark;

  --color-background: #0f172a;
  --color-surface: #1e293b;
  --color-text: #f1f5f9;
  --color-text-secondary: #94a3b8;
  --color-border: #334155;
  --color-hover: #334155;

  /* Colores específicos del menú lateral */
  --sidebar-background: #17243a;
  --sidebar-text: #cbd5e1;
  --sidebar-muted: #94a3b8;
  --sidebar-hover: #25364d;
  --sidebar-active: #254337;
  --sidebar-active-text: #4ade80;
}

/* Estilos generales de la aplicación */
body {
  margin: 0;
  font-family: Inter, Arial, sans-serif;
  background-color: var(--color-background);
  color: var(--color-text);
  transition: background-color 0.2s ease, color 0.2s ease;
}

/* Distribución horizontal del menú y el contenido */
.app-layout {
  display: flex;
  min-height: 100vh;
  width: 100%;
}

/* Zona situada a la derecha del menú */
.main-content {
  flex: 1;
  min-width: 0;
  background-color: var(--color-background);
  transition: background-color 0.2s ease;
}

/* Espacio destinado a las páginas */
.page-content {
  padding: 0;
  min-height: calc(100vh - 90px);
}

/* Aviso que se muestra sin sesión iniciada */
.locked-panel {
  padding: 80px 24px;
  text-align: center;
}

.locked-panel p {
  color: var(--color-text-secondary);
}

.locked-button {
  margin-top: 12px;
  padding: 10px 18px;
  border: none;
  border-radius: 8px;
  background-color: #16a36a;
  color: white;
  font-weight: 600;
  cursor: pointer;
}

.locked-button:hover {
  background-color: #128456;
}

/* Fondo oscuro detrás del menú móvil */
.mobile-menu-overlay {
  display: none;
}

/* Adaptación para móviles */
@media (max-width: 768px) {
  .mobile-menu-overlay {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 99;
    background-color: rgb(0 0 0 / 45%);
  }
}

/* Controles cómodos para el dedo en móviles. Usamos #app para aplicarlo en todas las páginas. */
@media (max-width: 768px) {
  #app button {
    min-height: 44px;
  }

  /* Safari en iPhone amplía la página al tocar campos con letra menor de 16px. */
  #app input,
  #app select {
    min-height: 44px;
    font-size: 16px;
  }
}

/* Safari en iPhone da a los campos de fecha un ancho propio que puede salirse de la pantalla. */
@media (max-width: 768px) {
  #app input[type='date'],
  #app input[type='month'] {
    -webkit-appearance: none;
    appearance: none;
    min-width: 0;
    max-width: 100%;
  }

  #app input::-webkit-date-and-time-value {
    text-align: left;
  }
}
</style>
