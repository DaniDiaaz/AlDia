import { createRouter, createWebHistory } from 'vue-router'

// Importamos el layout que contendrá el menú y las páginas.
import AppLayout from '@/components/layout/AppLayout.vue'

// Importamos las páginas de FINANCE.
import DashboardView from '../views/DashboardView.vue'
import TransactionView from '@/views/TransactionView.vue'
import CategoriesView from '@/views/CategoriesView.vue'
import BudgetView from '@/views/BudgetView.vue'
import StatisticsView from '@/views/StatisticsView.vue'
import SettingsView from '@/views/SettingsView.vue'

// Configuramos las rutas de navegación.
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),

  routes: [
    {
      // El layout será el contenedor de las páginas principales.
      path: '/',
      component: AppLayout,
      
      // Las rutas hijas se mostrarán dentro del RouterView del layout.
      children: [
        {
        path: '',
        name: 'dashboard',
        component: DashboardView,
        },
        {
          // Dirección para consultar y registrar movimientos.
          path: 'transactions',
          name: 'transactions',
          component: TransactionView
        },
        {
          // Dirección para gestionar categorías y subcategorías.
          path: 'categories',
          name: 'categories',
          component: CategoriesView
        },
        {
          // Dirección para consultar y gestionar los presupuestos mensuales.
          path: 'budgets',
          name: 'budgets',
          component: BudgetView
        },
        {
          // Dirección para consultar las estadísticas financieras.
          path: 'statistics',
          name: 'statistics',
          component: StatisticsView
        },
        {
          // Dirección para configurar las preferencias de FINANCE.
          path: 'settings',
          name: 'settings',
          component: SettingsView
        },
      ],
    },
  ],
})

export default router