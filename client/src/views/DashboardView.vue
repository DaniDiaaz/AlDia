<script setup lang="ts">

// Importamos las herramientas reactivas de Vue.
import { computed, onMounted, ref, watch } from 'vue'

// Importamos el componente reutilizable de indicadores financieros.
import FinanceSummaryCard from '@/components/dashboard/FinanceSummaryCard.vue'

// Importamos el servicio que obtiene las transacciones del backend.
import { getTransactions, type Transaction } from '@/services/transactionService'

// Importamos el servicio para consultar los presupuestos mensuales.
import { getBudgets, type Budget } from '@/services/budgetService'

// Importamos la función que obtiene el mes actual.
import { getCurrentMonth } from '@/utils/date'

// Guardamos los posibles errores de carga.
const transactionError = ref(false)
const budgetError = ref(false)

// Indicamos si las transacciones ya se han cargado.
const transactionsLoaded = ref(false)

// Guardamos las transacciones guardadas de Postgre.
const transactions = ref<Transaction[]>([])

// Guardamos los presupuestos del mes actual.
const budgets = ref<Budget[]>([])

// Guardamos el mes que el usuario quiere consultar. Inicialmente seleccionamos el mes actual.
const selectedMonth = ref(getCurrentMonth())

// Cargamos las transacciones y los presupuestosal entrar en el Dashboard.
onMounted(async () => {
  try {
    // Cargamos las transacciones del backend.
    transactions.value = await getTransactions()
    transactionsLoaded.value = true
  } catch (error) {
    transactionError.value = true

    // Mostramos cualquier error durante la carga.
    console.error('Error al cargar las transacciones del Dashboard:', error)
  }
})

// Actualizamos los presupuestos cuando cambia el mes seleccionado.
watch(selectedMonth, async (newMonth) => {
  budgetError.value = false

  // El selector queda vacío si el usuario borra el mes.
  if (!newMonth) {
    budgets.value = []
    return
  }

  try {
    // Consultamos los presupuestos del mes elegido.
    const monthBudgets = await getBudgets(newMonth)

    // Ignoramos la respuesta si mientras tanto se ha elegido otro mes.
    if (newMonth === selectedMonth.value) budgets.value = monthBudgets
  } catch (error) {
    if (newMonth === selectedMonth.value) {
      budgets.value = []
      budgetError.value = true
    }

    console.error('Error al cargar los presupuestos del Dashboard:', error)
  }
}, {
  // Ejecutamos la consulta también al entrar por primera vez.
  immediate: true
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

// Obtenemos las transacciones correspondientes al mes seleccionado.
const monthlyTransactions = computed(() => {
  return transactions.value.filter(
    transaction => transaction.transaction_date.substring(0, 7) === selectedMonth.value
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

// Agrupamos los gastos del mes actual por categoría.
const expensesByCategory = computed(() => {
  // Guardamos el total acumulado de cada categoría.
  const categoryTotals = new Map<number, {
    categoryId: number
    categoryName: string
    categoryColor: string
    total: number
  }>()

  // Recorremos únicamente las transacciones de tipo gasto.
  monthlyTransactions.value
    .filter(transaction => transaction.type === 'expense')
    .forEach(transaction => {
      const categoryId = transaction.category_id
      const existingCategory = categoryTotals.get(categoryId)

      if (existingCategory) {
        // Si la categoría ya existe, sumamos el importe.
        existingCategory.total += transaction.amount
      } else {
        // Si no existe, creamos una nueva entrada.
        categoryTotals.set(categoryId, {
          categoryId,
          categoryName: transaction.category_name,
          categoryColor: transaction.category_color || '#64748b',
          total: transaction.amount,
        })
      }
    })

  // Ordenamos las categorías de mayor a menor gasto.
  return Array.from(categoryTotals.values())
    .sort((a, b) => b.total - a.total)
})

// Calculamos el porcentaje que representa cada categoría.
function getCategoryPercentage(amount: number): number {
  if (monthlyExpenses.value === 0) {
    return 0
  }

  return (amount / monthlyExpenses.value) * 100
}

// Calculamos el ancho de la barra del gráfico.
function getCategoryBarWidth(amount: number): string {
  return `${getCategoryPercentage(amount)}%`
}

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

// Evitamos mostrar 0 € cuando todavía no conocemos los datos.
function formatSummary(amount: number): string {
  return transactionsLoaded.value ? formatCurrency(amount) : '—'
}

// Definimos las tarjetas con los importes calculados.
const summaryCards = computed(() => [
  {
    title: 'BALANCE ACTUAL',
    amount: formatSummary(currentBalance.value),
    description: 'Balance acumulado',
    icon: '💰',
    variant: 'primary' as const,
  },
  {
    title: 'INGRESOS DEL MES',
    amount: formatSummary(monthlyIncome.value),
    description: 'Ingresos registrados este mes',
    icon: '📈',
    variant: 'success' as const,
  },
  {
    title: 'GASTOS DEL MES',
    amount: formatSummary(monthlyExpenses.value),
    description: 'Gastos registrados este mes',
    icon: '📉',
    variant: 'danger' as const,
  },
  {
    title: 'AHORRO DEL MES',
    amount: formatSummary(monthlySavings.value),
    description: 'Ingresos menos gastos',
    icon: '🐷',
    variant: 'info' as const,
  },
])
</script>

<template>
  <div class="dashboard">

    <!-- Introducción y selector del periodo del Dashboard. -->
    <section class="dashboard-welcome">
      <div class="dashboard-welcome-info">
        <h2>Resumen financiero</h2>
        <p>Consulta el estado general de tus finanzas personales.</p>
      </div>

      <!-- Selector del mes que queremos consultar. -->
      <div class="month-selector">
        <label for="dashboard-month">Consultar mes</label>

        <input id="dashboard-month" v-model="selectedMonth" type="month" />
      </div>
    </section>

    <!-- Aviso si no se han podido cargar los movimientos. -->
    <p v-if="transactionError" role="alert">
      No se pudieron cargar los movimientos. Recarga la página para volver a intentarlo.
    </p>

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
          {{ transactionsLoaded ? 'Todavía no has registrado ningún movimiento.' : transactionError ? 'No se pudieron cargar los movimientos.' : 'Cargando movimientos...' }}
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
          {{ budgetError ? 'No se pudieron cargar los presupuestos.' : 'No tienes presupuestos para este mes.' }}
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
      <!-- Panel con el gráfico de gastos por categoría. -->
      <article class="dashboard-panel expenses-chart-panel">
        <h3>Gastos por categoría</h3>
        <p class="chart-description">
          Distribución de tus gastos durante este mes.
        </p>

        <!-- Mensaje cuando todavía no hay gastos. -->
        <p v-if="expensesByCategory.length === 0" class="empty-movements">
          {{ transactionsLoaded ? 'Todavía no tienes gastos registrados este mes.' : transactionError ? 'No se pudieron cargar los gastos.' : 'Cargando gastos...' }}
        </p>

        <!-- Mostramos una barra por cada categoría. -->
        <div v-else class="expenses-chart">
          <div v-for="category in expensesByCategory" :key="category.categoryId" class="expense-category">
            <!-- Nombre, importe y porcentaje de la categoría. -->
            <div class="expense-category-header">
              <div class="expense-category-name">
                <span class="movement-category-dot" :style="{ backgroundColor: category.categoryColor }"></span>

                <strong>{{ category.categoryName }}</strong>
              </div>

              <div class="expense-category-values">
                <strong>{{ formatCurrency(category.total) }}</strong>
                <span>{{ getCategoryPercentage(category.total).toFixed(1) }} %</span>
              </div>
            </div>

            <!-- Barra proporcional al gasto de la categoría. -->
            <div class="expense-bar-track">
              <div class="expense-bar-fill" :style="{
                width: getCategoryBarWidth(category.total),
                backgroundColor: category.categoryColor
              }"></div>
            </div>
          </div>
        </div>

        <!-- Total de gastos del mes. -->
        <div v-if="expensesByCategory.length > 0" class="expenses-chart-total">
          <span>Total de gastos</span>
          <strong>{{ formatCurrency(monthlyExpenses) }}</strong>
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

/* Distribución del encabezado y el selector del mes. */
.dashboard-welcome {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 25px;
}

/* Información del encabezado. */
.dashboard-welcome-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* Contenedor del selector. */
.month-selector {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 170px;
}

/* Etiqueta del selector. */
.month-selector label {
  color: var(--color-text-secondary);
  font-size: 12px;
  font-weight: 600;
}

/* Campo para seleccionar el mes. */
.month-selector input {
  padding: 10px 12px;
  color: var(--color-text);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  font-family: inherit;
  font-size: 13px;
  outline: none;
}

/* Resaltamos el campo cuando está seleccionado. */
.month-selector input:focus {
  border-color: var(--color-primary);
}

/* Adaptación del encabezado para móviles. */
@media (max-width: 650px) {
  .dashboard-welcome {
    align-items: stretch;
    flex-direction: column;
  }

  .month-selector {
    width: 100%;
  }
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

/* El gráfico de gastos ocupa todo el ancho del Dashboard. */
.expenses-chart-panel {
  grid-column: 1 / -1;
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

/* Texto secundario que explica el periodo del gráfico. */
.chart-description {
  margin: -4px 0 20px;
}

/* Contenedor de las barras del gráfico. */
.expenses-chart {
  display: flex;
  flex-direction: column;
  gap: 20px;
  margin-top: 22px;
}

/* Cada categoría representada en el gráfico. */
.expense-category {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

/* Nombre, importe y porcentaje de la categoría. */
.expense-category-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
}

/* Nombre de la categoría y su indicador de color. */
.expense-category-name {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.expense-category-name strong {
  overflow: hidden;
  color: var(--color-text);
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Importe y porcentaje de cada categoría. */
.expense-category-values {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.expense-category-values strong {
  color: var(--color-text);
}

.expense-category-values span {
  color: var(--color-text-secondary);
  font-size: 11px;
}

/* Fondo de cada barra del gráfico. */
.expense-bar-track {
  width: 100%;
  height: 10px;
  overflow: hidden;
  background: var(--color-border);
  border-radius: 20px;
}

/* Barra coloreada según la categoría. */
.expense-bar-fill {
  height: 100%;
  min-width: 2px;
  border-radius: 20px;
  transition: width 0.3s ease;
}

/* Resumen total al pie del gráfico. */
.expenses-chart-total {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--color-border);
  color: var(--color-text-secondary);
  font-size: 13px;
}

.expenses-chart-total strong {
  color: var(--color-text);
  font-size: 15px;
}

/* Evitamos que los importes y nombres largos ensanchen los paneles. */
@media (max-width: 650px) {
  .dashboard-bottom {
    grid-template-columns: minmax(0, 1fr);
  }

  .dashboard-panel {
    min-width: 0;
  }

  .movement-description,
  .movement-meta,
  .dashboard-budget-category strong {
    overflow-wrap: anywhere;
  }

  .expense-category-name strong {
    overflow-wrap: anywhere;
    white-space: normal;
  }
}

@media (max-width: 360px) {
  .dashboard-panel {
    padding: 18px;
  }
}
</style>
