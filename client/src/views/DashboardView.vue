<script setup lang="ts">

// Importamos las herramientas reactivas de Vue.
import { computed, onMounted, ref } from 'vue'

// Importamos el componente reutilizable de indicadores financieros.
import FinanceSummaryCard from '@/components/dashboard/FinanceSummaryCard.vue'

// Importamos el servicio que obtiene las transacciones del backend.
import { getTransactions, type Transaction } from '@/services/transactionService'

// Importamos el servicio para consultar los presupuestos mensuales.
import { getBudgets, type Budget } from '@/services/budgetService'

// Guardamos las transacciones guardadas de Postgre.
const transactions = ref<Transaction[]>([])

// Guardamos los presupuestos del mes actual.
const budgets = ref<Budget[]>([])

// Obtenemos el mes actual utilizando la fecha local.
const currentMonth = computed(() => {
  const now = new Date()

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
})

// Cargamos las transacciones y los presupuestosal entrar en el Dashboard.
onMounted(async () => {
  try {
    // Cargamos las transacciones del backend.
    transactions.value = await getTransactions()

  } catch (error) {
    // Mostramos cualquier error durante la carga.
    console.error('Error al cargar las transacciones del Dashboard:', error)
  }

  // Consultamos los presupuestos del mes actual.
  try {
    budgets.value = await getBudgets(currentMonth.value)
  } catch (error) {
    console.error('Error al cargar los presupuestos del Dashboard:', error)
  }
})

// Calculamos el balance acumulado: ingresos menos gastos.
const currentBalance = computed(() => {
  const income = transactions.value
    .filter(transaction => transaction.type === 'income')
    .reduce((total, transaction) => total + transaction.amount, 0)

  const expenses = transactions.value
    .filter(transaction => transaction.type === 'expense')
    .reduce((total, transaction) => total + transaction.amount, 0)

  return income - expenses
})

// Obtenemos las transacciones correspondientes al mes actual.
const monthlyTransactions = computed(() => {
  return transactions.value.filter(
    transaction => transaction.transaction_date.substring(0, 7) === currentMonth.value
  )
})

// Calculamos los ingresos del mes actual.
const monthlyIncome = computed(() =>
  monthlyTransactions.value
    .filter(transaction => transaction.type === 'income')
    .reduce((total, transaction) => total + transaction.amount, 0),
)

// Calculamos los gastos del mes actual.
const monthlyExpenses = computed(() =>
  monthlyTransactions.value
    .filter(transaction => transaction.type === 'expense')
    .reduce((total, transaction) => total + transaction.amount, 0),
)

// Calculamos el ahorro mensual.
const monthlySavings = computed(() => monthlyIncome.value - monthlyExpenses.value)

// Obtenemos los 5 movimientos más recientes.
const latestTransactions = computed(() =>
  [...transactions.value]
    // Ordenamos por fecha descendente y, en caso de empate, por ID.
    .sort((a, b) =>
      b.transaction_date.localeCompare(a.transaction_date) || b.id - a.id,
    )
    // Mostramos únicamente los 5 primeros.
    .slice(0, 5),
)

// Calculamos el ancho de la barra sin repetir valores inferiores a 0% ni superiores a 100%.
function getProgressWidth(percentage: number): string {
  const safePercentage = Math.min(Math.max(percentage, 0), 100)

  return `${safePercentage}%`
}

// Elegimos el color de la barra según el porcentaje del presupuesto utilizado.
function getProgressClass(percentage: number): string {
  if (percentage > 100) {
    return 'progress-over'
  }

  if (percentage >= 75) {
    return 'progress-warning'
  }

  return 'progress-normal'
}

// Convertimos la fecha de la transacción al formato español.
function formatMovementDate(date: string): string {
  const [year, month, day] = date.split('-')

  // Construimos la fecha local para evitar desfases horarios.
  return new Intl.DateTimeFormat('es-ES').format(
    new Date(Number(year), Number(month) - 1, Number(day)),
  )
}

// Formateamos los importes como moneda española.
function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
  }).format(amount)
}

// Definimos las tarjetas con los importes calculados.
const summaryCards = computed(() => [
  {
    title: 'BALANCE ACTUAL',
    amount: formatCurrency(currentBalance.value),
    description: 'Balance acumulado',
    icon: '💰',
    variant: 'primary' as const,
  },
  {
    title: 'INGRESOS DEL MES',
    amount: formatCurrency(monthlyIncome.value),
    description: 'Ingresos registrados este mes',
    icon: '📈',
    variant: 'success' as const,
  },
  {
    title: 'GASTOS DEL MES',
    amount: formatCurrency(monthlyExpenses.value),
    description: 'Gastos registrados este mes',
    icon: '📉',
    variant: 'danger' as const,
  },
  {
    title: 'AHORRO DEL MES',
    amount: formatCurrency(monthlySavings.value),
    description: 'Ingresos menos gastos',
    icon: '🐷',
    variant: 'info' as const,
  },
])
</script>

<template>
  <div class="dashboard">

    <!-- Introducción al resumen financiero -->
    <section class="dashboard-welcome">
      <h2>Resumen financiero</h2>
      <p>Consulta el estado general de tus finanzas personales.</p>
    </section>

    <!-- Indicadores financieros principales -->
    <section class="summary-grid">

      <!-- Generamos una tarjeta por cada indicador definido -->
      <FinanceSummaryCard v-for="card in summaryCards" :key="card.title" :title="card.title" :amount="card.amount"
        :description="card.description" :icon="card.icon" :variant="card.variant" />
    </section>

    <!-- Secciones que desarrollaremos más adelante -->
    <section class="dashboard-bottom">

      <!-- Panel con los últimos movimientos registrados. -->
      <article class="dashboard-panel">
        <h3>Últimos movimientos</h3>

        <!-- Mensaje cuando todavía no existen movimientos. -->
        <p v-if="latestTransactions.length === 0" class="empty-movements">
          Todavía no has registrado ningún movimiento.
        </p>

        <!-- Lista de los cinco movimientos más recientes. -->
        <div v-else class="movement-list">
          <div v-for="transaction in latestTransactions" :key="transaction.id" class="movement-item">
            <!-- Información de la transacción. -->
            <div class="movement-info">
              <span class="movement-category-dot" :style="{ backgroundColor: transaction.category_color }"></span>

              <div class="movement-details">
                <span class="movement-description">
                  {{ transaction.description }}
                </span>

                <span class="movement-meta">
                  {{ transaction.category_name }} ·
                  {{ formatMovementDate(transaction.transaction_date) }}
                </span>
              </div>
            </div>

            <!-- Importe con formato y color según el tipo. -->
            <span class="movement-amount" :class="transaction.type">
              {{ transaction.type === 'income' ? '+' : '-' }}{{ formatCurrency(transaction.amount) }}
            </span>
          </div>
        </div>
      </article>

      <!-- Panel con el resumen de los presupuestos mensuales. -->
      <article class="dashboard-panel">
        <h3>Resumen de presupuestos</h3>

        <!-- Mensaje cuando todavía no hay presupuestos. -->
        <p v-if="budgets.length === 0" class="empty-movements">
          No tienes presupuestos para este mes.
        </p>

        <!-- Mostramos los presupuestos disponibles. -->
        <div v-else class="dashboard-budget-list">
          <div v-for="budget in budgets" :key="budget.id" class="dashboard-budget-item">
            <!-- Nombre de la categoría y porcentaje utilizado. -->
            <div class="dashboard-budget-header">
              <div class="dashboard-budget-category">
                <span class="movement-category-dot" :style="{ backgroundColor: budget.category_color }"></span>

                <strong>{{ budget.category_name }}</strong>
              </div>

              <span>{{ budget.percentage_used.toFixed(1) }} %</span>
            </div>

            <!-- Barra de progreso del presupuesto. -->
            <div class="progress-track">
              <div class="progress-fill" :class="getProgressClass(budget.percentage_used)"
                :style="{ width: getProgressWidth(budget.percentage_used) }"></div>
            </div>

            <!-- Información económica del presupuesto. -->
            <div class="dashboard-budget-footer">
              <span>
                Gastado: {{ formatCurrency(budget.spent) }}
              </span>

              <span v-if="budget.remaining >= 0">
                Restante: {{ formatCurrency(budget.remaining) }}
              </span>

              <span v-else class="budget-exceeded">
                Excedido: {{ formatCurrency(Math.abs(budget.remaining)) }}
              </span>
            </div>
          </div>
        </div>
      </article>

    </section>

  </div>
</template>

<style scoped>
/* Espaciado general del dashboard */
.dashboard {
  padding: 32px;
}

/* Introducción de la página */
.dashboard-welcome {
  margin-bottom: 25px;
}

.dashboard-welcome h2 {
  margin: 0 0 8px;
  color: var(--color-text);
  font-size: 20px;
}

.dashboard-welcome p {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 14px;
}

/* Distribución de las cuatro tarjetas */
.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 18px;
}

/* Distribución de las secciones inferiores */
.dashboard-bottom {
  display: grid;
  grid-template-columns: 1.5fr 1fr;
  gap: 18px;
  margin-top: 24px;
}

/* Diseño de los paneles inferiores */
.dashboard-panel {
  min-height: 200px;
  padding: 24px;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
}

.dashboard-panel h3 {
  margin: 0 0 12px;
  color: var(--color-text);
  font-size: 16px;
}

.dashboard-panel p {
  color: var(--color-text-secondary);
  font-size: 13px;
}

/* Lista de últimos movimientos. */
.movement-list {
  display: flex;
  flex-direction: column;
  gap: 18px;
  margin-top: 20px;
}

/* Distribución de cada movimiento. */
.movement-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

/* Información de la categoría y descripción. */
.movement-info {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

/* Punto identificativo del color de la categoría. */
.movement-category-dot {
  width: 10px;
  height: 10px;
  flex-shrink: 0;
  border-radius: 50%;
}

/* Descripción y datos secundarios. */
.movement-details {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.movement-description {
  color: var(--color-text);
  font-size: 13px;
  font-weight: 600;
}

.movement-meta {
  color: var(--color-text-secondary);
  font-size: 11px;
}

/* Importe del movimiento. */
.movement-amount {
  flex-shrink: 0;
  font-size: 13px;
  font-weight: 700;
}

.movement-amount.income {
  color: #16a34a;
}

.movement-amount.expense {
  color: #dc2626;
}

/* Mensaje cuando no hay movimientos. */
.empty-movements {
  margin-top: 20px;
  color: var(--color-text-secondary);
  font-size: 13px;
}

/* Adaptación para pantallas medianas */
@media (max-width: 1100px) {
  .summary-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* Adaptación para móviles */
@media (max-width: 650px) {
  .dashboard {
    padding: 20px;
  }

  .summary-grid,
  .dashboard-bottom {
    grid-template-columns: 1fr;
  }
}

/* Lista de presupuestos del Dashboard. */
.dashboard-budget-list {
  display: flex;
  flex-direction: column;
  gap: 22px;
  margin-top: 20px;
}

/* Cada presupuesto individual. */
.dashboard-budget-item {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

/* Cabecera con categoría y porcentaje utilizado. */
.dashboard-budget-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 14px;
}

/* Nombre de la categoría y su indicador de color. */
.dashboard-budget-category {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

/* Barra de fondo del progreso. */
.progress-track {
  width: 100%;
  height: 9px;
  overflow: hidden;
  background: var(--color-border);
  border-radius: 20px;
}

/* Parte de la barra que representa el gasto. */
.progress-fill {
  height: 100%;
  border-radius: 20px;
  transition: width 0.3s ease;
}

/* Colores según el porcentaje consumido. */
.progress-normal {
  background: #16a36a;
}

.progress-warning {
  background: #f59e0b;
}

.progress-over {
  background: #dc2626;
}

/* Importes gastados y restantes. */
.dashboard-budget-footer {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px 12px;
  color: var(--color-text-secondary);
  font-size: 12px;
}

/* Aviso cuando se supera el límite. */
.budget-exceeded {
  color: #dc2626;
  font-weight: 600;
}
</style>