<script setup lang="ts">
import { RouterLink } from 'vue-router'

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
  <aside class="sidebar">
    <!-- Identidad y nombre de la aplicación -->
    <div class="sidebar-brand">
      <div class="brand-icon">F</div>
      <span>FINANCE</span>
    </div>

    <!-- Opciones principales de navegación -->
    <nav class="sidebar-navigation">
      <p class="navigation-title">MENÚ PRINCIPAL</p>

      <!-- Generamos un enlace por cada opción del menú -->
      <RouterLink
        v-for="item in menuItems"
        :key="item.path"
        :to="item.path"
        class="navigation-link"
        :exact-active-class="'active'"
      >
        <span class="navigation-icon">{{ item.icon }}</span>
        <span>{{ item.name }}</span>
      </RouterLink>
    </nav>

    <!-- Acceso a la configuración de la aplicación -->
    <div class="sidebar-footer">
      <RouterLink to="/settings" class="navigation-link">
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

/* Logotipo y nombre de FINANCE */
.sidebar-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 8px;
  margin-bottom: 45px;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 1px;
  color: var(--color-text);
}

/* Cuadrado verde que representa el logotipo */
.brand-icon {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background-color: #16a36a;
  color: #ffffff;
  font-size: 20px;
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
</style>
