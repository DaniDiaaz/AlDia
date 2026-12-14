<script setup lang="ts">
import { RouterLink } from 'vue-router'

// Recibimos el estado de apertura del menú móvil.
defineProps<{
  isOpen: boolean
}>()

// Emitimos el evento para cerrar el menú.
defineEmits<{
  close: []
}>()

// Definimos las opciones de navegación del menú lateral.
// Cada opción tiene un nombre, una ruta y un icono.
const menuItems = [
  {
    name: 'Dashboard',
    path: '/',
    icon: '🏠',
  },
  {
    name: 'Transacciones',
    path: '/transactions',
    icon: '💳',
  },
  {
    name: 'Categorías',
    path: '/categories',
    icon: '🏷️',
  },
  {
    name: 'Presupuestos',
    path: '/budgets',
    icon: '💰',
  },
  {
    name: 'Estadísticas',
    path: '/statistics',
    icon: '📊',
  },
]
</script>

<template>
  <aside class="sidebar" :class="{ 'sidebar-open': isOpen }">
    <!-- Identidad y nombre de la aplicación -->
    <div class="sidebar-brand">
      <img src="/favicon.svg" alt="Logotipo de AlDía" class="brand-icon">
      <span>AlDía</span>
    </div>

    <!-- Opciones principales de navegación -->
    <nav class="sidebar-navigation">
      <p class="navigation-title">MENÚ PRINCIPAL</p>

      <!-- Generamos un enlace por cada opción del menú -->
      <RouterLink v-for="item in menuItems" :key="item.path" :to="item.path" class="navigation-link"
        :exact-active-class="'active'" @click="$emit('close')">
        <span class="navigation-icon">{{ item.icon }}</span>
        <span>{{ item.name }}</span>
      </RouterLink>
    </nav>

    <!-- Acceso a la configuración de la aplicación -->
    <div class="sidebar-footer">
      <RouterLink to="/settings" class="navigation-link" @click="$emit('close')">
        <span class="navigation-icon">⚙️</span>
        <span>Configuración</span>
      </RouterLink>
    </div>
  </aside>
</template>


<style scoped>
/* Contenedor principal del menú lateral */
.sidebar {
  width: 250px;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  padding: 24px 16px;

  /* Los colores dependen del tema seleccionado */
  background-color: var(--sidebar-background);
  color: var(--sidebar-text);

  border-right: 1px solid var(--color-border);
  transition: background-color 0.2s ease, color 0.2s ease;
}

/* Logotipo y nombre de AlDía */
.sidebar-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 8px;
  margin-bottom: 45px;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 0;
  color: var(--color-text);
}

/* Icono de la aplicación AlDía */
.brand-icon {
  width: 40px;
  height: 40px;
  display: block;
  object-fit: contain;
  border-radius: 10px;
}

/* Título de la sección de navegación */
.navigation-title {
  margin: 0 0 12px 10px;
  color: var(--sidebar-muted);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 1px;
}

/* Enlaces del menú */
.navigation-link {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  margin-bottom: 6px;
  border-radius: 8px;
  color: var(--sidebar-text);
  text-decoration: none;
  font-size: 14px;
  transition: background-color 0.2s ease, color 0.2s ease;
}

/* Iconos de cada opción */
.navigation-icon {
  font-size: 17px;
}

/* Efecto al pasar el ratón */
.navigation-link:hover {
  background-color: var(--sidebar-hover);
}

/* Estilo de la página actualmente seleccionada */
.navigation-link.active {
  background-color: var(--sidebar-active);
  color: var(--sidebar-active-text);
  font-weight: 600;
}

/* Mantiene la configuración en la parte inferior */
.sidebar-footer {
  margin-top: auto;
}

/* Evitamos que el menú se comprima en escritorio */
.sidebar {
  flex-shrink: 0;
}

/* Adaptación del menú para móviles */
@media (max-width: 768px) {
  .sidebar {
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    z-index: 100;
    width: 270px;
    min-height: 100vh;
    overflow-y: auto;

    /* Ocultamos el menú fuera de la pantalla */
    transform: translateX(-100%);
    transition: transform 0.25s ease;
  }

  /* Mostramos el menú cuando está abierto */
  .sidebar.sidebar-open {
    transform: translateX(0);
  }
}
</style>
