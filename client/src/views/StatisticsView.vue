<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

// Importamos el servicio y el tipo de transacción.
import {
    getTransactions,
    type Transaction
} from '@/services/transactionService'

// Importamos el componente de notificaciones personalizadas.
import ToastMessage from '@/components/common/ToastMessage.vue'

// Importamos la función que obtiene el mes actual.
import { getCurrentMonth } from '@/utils/date'

// Guardamos todas las transacciones recibidas desde la API.
const transactions = ref<Transaction[]>([])

// Controlamos el mes que queremos consultar.
const selectedMonth = ref(getCurrentMonth())

// Indicamos si estamos cargando los datos.
const loading = ref(false)

// Controlamos la notificación personalizada.
const showToast = ref(false)
const toastMessage = ref('')
const toastType = ref<'success' | 'error'>('error')

// Mostramos una notificación personalizada.
function showNotification(
    message: string,
    type: 'success' | 'error' = 'error'
): void {
    toastMessage.value = message
    toastType.value = type
    showToast.value = true
}

// Consultamos las transacciones de la API.
async function loadTransactions(): Promise<void> {
    loading.value = true

    try {
        transactions.value = await getTransactions()
    } catch (error) {
        console.error('Error al cargar las estadísticas:', error)

        showNotification(
            'No se pudieron cargar las estadísticas. Comprueba la conexión con el servidor.',
            'error'
        )
    } finally {
        loading.value = false
    }
}

// Filtramos las transacciones por el mes seleccionado.
const monthlyTransactions = computed(() => {
    return transactions.value.filter(transaction =>
        transaction.transaction_date.slice(0, 7) === selectedMonth.value
    )
})

// Calculamos el total de ingresos del mes.
const totalIncome = computed(() => {
    return monthlyTransactions.value
        .filter(transaction => transaction.type === 'income')
        .reduce((total, transaction) => total + transaction.amount, 0)
})

// Calculamos el gasto total del mes.
const totalExpenses = computed(() => {
    return monthlyTransactions.value
        .filter(transaction => transaction.type === 'expense')
        .reduce((total, transaction) => total + transaction.amount, 0)
})

// Agrupamos los gastos del mes por categoría.
const expensesByCategory = computed(() => {
    // Nos quedamos únicamente con las transacciones de tipo gasto.
    const expenses = monthlyTransactions.value.filter(
        transaction => transaction.type === 'expense'
    )

    // Creamos un mapa para acumular los importes de cada categoría.
    const categories = new Map<number, {
        name: string
        color: string
        total: number
    }>()

    expenses.forEach(transaction => {
        // Comprobamos si ya existe esa categoría en el mapa.
        const category = categories.get(transaction.category_id)

        if (category) {
            // Si existe, sumamos el importe al total acumulado.
            category.total += transaction.amount
        } else {
            // Si no existe, creamos una nueva entrada.
            categories.set(transaction.category_id, {
                name: transaction.category_name,
                color: transaction.category_color,
                total: transaction.amount
            })
        }
    })

    // Convertimos el mapa en un array y ordenamos de mayor a menor gasto.
    return Array.from(categories.entries())
        .map(([id, category]) => ({
            id,
            ...category,
            // Calculamos el porcentaje sobre el gasto total.
            percentage: totalExpenses.value > 0
                ? (category.total / totalExpenses.value) * 100
                : 0
        }))
        .sort((a, b) => b.total - a.total)
})

// Obtenemos las 3 categorías con mayor gasto.
const topExpenseCategories = computed(() => {
    return expensesByCategory.value.slice(0, 3)
})

// Obtenemos la categoría en la que más hemos gastado.
const highestExpenseCategory = computed(() => {
    return expensesByCategory.value[0] ?? null
})

// Calculamos el ahorro del mes.
const totalSavings = computed(() => {
    return totalIncome.value - totalExpenses.value
})

// Calculamos el porcentaje de ahorro respecto a los ingresos.
const savingsPercentage = computed(() => {
    if (totalIncome.value === 0) return 0

    return (totalSavings.value / totalIncome.value) * 100
})

// Calculamos los datos de ingresos y gastos de los últimos 6 meses.
const monthlyEvolution = computed(() => {
    const months: {
        key: string
        label: string
        income: number
        expenses: number
    }[] = []

    // Obtenemos el mes actual.
    const currentDate = new Date()

    // Recorremos los últimos 6 meses, incluyendo el actual.
    for (let i = 5; i >= 0; i--) {
        const date = new Date(
            currentDate.getFullYear(),
            currentDate.getMonth() - i,
            1
        )

        // Construimos la clave con formato YYYY-MM.
        const year = date.getFullYear()
        const month = String(date.getMonth() + 1).padStart(2, '0')
        const key = `${year}-${month}`

        // Obtenemos el nombre abreviado del mes.
        const label = new Intl.DateTimeFormat('es-ES', {
            month: 'short'
        }).format(date)

        // Filtramos las transacciones correspondientes a este mes.
        const monthTransactions = transactions.value.filter(transaction =>
            transaction.transaction_date.slice(0, 7) === key
        )

        // Sumamos los ingresos del mes.
        const income = monthTransactions
            .filter(transaction => transaction.type === 'income')
            .reduce((total, transaction) => total + transaction.amount, 0)

        // Sumamos los gastos del mes.
        const expenses = monthTransactions
            .filter(transaction => transaction.type === 'expense')
            .reduce((total, transaction) => total + transaction.amount, 0)

        // Guardamos los resultados del mes.
        months.push({
            key,
            label,
            income,
            expenses
        })
    }

    return months
})

// Obtenemos el importe más alto para calcular la altura de las barras.
const maxMonthlyAmount = computed(() => {
    return Math.max(
        ...monthlyEvolution.value.flatMap(month => [
            month.income,
            month.expenses
        ]),
        1
    )
})

// Formateamos los importes en euros.
function formatCurrency(amount: number): string {
    return new Intl.NumberFormat('es-ES', {
        style: 'currency',
        currency: 'EUR'
    }).format(amount)
}

// Obtenemos el mes anterior al seleccionado y los días que debemos comparar.
const comparison = computed(() => {
    const currentMonth = getCurrentMonth()
    const [year, month] = selectedMonth.value.split('-').map(Number)

    // No comparamos si no hay un mes elegido o si todavía no ha empezado.
    if (!year || !month || selectedMonth.value > currentMonth) return null

    const previousDate = new Date(year, month - 2, 1)
    const key = `${previousDate.getFullYear()}-${String(previousDate.getMonth() + 1).padStart(2, '0')}`
    const name = new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(previousDate)

    // Si el mes está en curso, comparamos los mismos días de ambos meses.
    let lastDay: number | null = null

    if (selectedMonth.value === currentMonth) {
        // Incluimos los movimientos anotados con fecha futura, que ya cuentan en los totales.
        const day = Math.max(
            new Date().getDate(),
            ...monthlyTransactions.value.map(transaction => Number(transaction.transaction_date.slice(8, 10)))
        )
        const daysInMonth = new Date(year, month, 0).getDate()
        const daysInPreviousMonth = new Date(year, month - 1, 0).getDate()

        if (day < daysInMonth && day < daysInPreviousMonth) lastDay = day
    }

    return { key, name, lastDay }
})

// Filtramos las transacciones del mes anterior que entran en la comparación.
const previousTransactions = computed(() => {
    const period = comparison.value

    if (!period) return []

    return transactions.value.filter(transaction =>
        transaction.transaction_date.slice(0, 7) === period.key &&
        (period.lastDay === null || Number(transaction.transaction_date.slice(8, 10)) <= period.lastDay)
    )
})

// Sumamos los movimientos de un tipo.
function sumByType(items: Transaction[], type: Transaction['type']): number {
    return items
        .filter(transaction => transaction.type === type)
        .reduce((total, transaction) => total + transaction.amount, 0)
}

// Texto y color de cada comparación.
interface Change {
    text: string
    tone: 'good' | 'bad' | 'neutral'
}

const decimalFormatter = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 })

// Describimos la diferencia entre dos importes.
function describeChange(
    current: number,
    previous: number,
    increaseIsGood: boolean,
    showPercentage = true
): Change {
    const difference = current - previous

    // Ignoramos diferencias inferiores a un céntimo, debidas al redondeo.
    if (Math.abs(difference) < 0.005) return { text: '= Sin cambios', tone: 'neutral' }

    const increased = difference > 0
    let text = `${increased ? '↑' : '↓'} ${formatCurrency(Math.abs(difference))} ${increased ? 'más' : 'menos'}`

    // Sin un importe anterior no se puede calcular un porcentaje.
    if (showPercentage && previous > 0) {
        text += ` (${decimalFormatter.format((Math.abs(difference) / previous) * 100)} %)`
    }

    return { text, tone: increased === increaseIsGood ? 'good' : 'bad' }
}

// Comparamos los indicadores principales. Es null si no hay datos con los que comparar.
const summaryChanges = computed(() => {
    if (previousTransactions.value.length === 0) return null

    const income = sumByType(previousTransactions.value, 'income')
    const expenses = sumByType(previousTransactions.value, 'expense')
    const savings = income - expenses

    // La tasa de ahorro se compara en puntos y necesita ingresos en ambos periodos.
    let rate: Change | null = null

    if (income > 0 && totalIncome.value > 0) {
        const points = savingsPercentage.value - (savings / income) * 100

        rate = Math.abs(points) < 0.05
            ? { text: '= Sin cambios', tone: 'neutral' }
            : {
                text: `${points > 0 ? '↑' : '↓'} ${decimalFormatter.format(Math.abs(points))} puntos ${points > 0 ? 'más' : 'menos'}`,
                tone: points > 0 ? 'good' : 'bad'
            }
    }

    return {
        income: describeChange(totalIncome.value, income, true),
        expenses: describeChange(totalExpenses.value, expenses, false),
        // El ahorro puede ser negativo, y entonces un porcentaje sería engañoso.
        savings: describeChange(totalSavings.value, savings, true, false),
        rate
    }
})

// Comparamos el gasto de cada categoría, incluidas las que solo aparecen en uno de los meses.
const categoryChanges = computed(() => {
    const categories = new Map<number, {
        id: number
        name: string
        color: string
        current: number
        previous: number
    }>()

    const addExpenses = (items: Transaction[], period: 'current' | 'previous') => {
        for (const transaction of items) {
            if (transaction.type !== 'expense') continue

            const category = categories.get(transaction.category_id) ?? {
                id: transaction.category_id,
                name: transaction.category_name,
                color: transaction.category_color,
                current: 0,
                previous: 0
            }

            category[period] += transaction.amount
            categories.set(transaction.category_id, category)
        }
    }

    addExpenses(monthlyTransactions.value, 'current')
    addExpenses(previousTransactions.value, 'previous')

    // Mostramos primero los mayores cambios.
    return Array.from(categories.values())
        .map(category => ({
            ...category,
            change: describeChange(category.current, category.previous, false)
        }))
        .sort((a, b) =>
            Math.abs(b.current - b.previous) - Math.abs(a.current - a.previous)
        )
})

// Cargamos las transacciones al entrar en la página.
onMounted(() => {
    loadTransactions()
})
</script>

<template>
    <!-- Contenedor principal de la página. -->
    <main class="statistics-page">

        <!-- Cabecera con el título y el selector del periodo. -->
        <section class="statistics-header">

            <div class="statistics-welcome">
                <h2>Estadísticas</h2>
                <p>Analiza la evolución de tus finanzas personales.</p>
            </div>

            <!-- Selector del periodo de consulta. -->
            <div class="month-selector">
                <label for="statistics-month">Periodo de análisis</label>
                <input id="statistics-month" v-model="selectedMonth" type="month" />
            </div>

        </section>

        <!-- Indicadores financieros del periodo seleccionado. -->
        <section class="statistics-summary">

            <!-- Total de ingresos. -->
            <article class="stat-card stat-income">
                <div class="stat-card-top">
                    <span class="stat-label">Ingresos totales</span>
                    <span class="stat-icon">↗</span>
                </div>

                <strong>{{ formatCurrency(totalIncome) }}</strong>

                <span v-if="summaryChanges" class="stat-change" :class="`change-${summaryChanges.income.tone}`">
                    {{ summaryChanges.income.text }}
                </span>

                <span class="stat-description">
                    Dinero recibido durante el periodo
                </span>
            </article>

            <!-- Total de gastos. -->
            <article class="stat-card stat-expenses">
                <div class="stat-card-top">
                    <span class="stat-label">Gastos totales</span>
                    <span class="stat-icon">↘</span>
                </div>

                <strong>{{ formatCurrency(totalExpenses) }}</strong>

                <span v-if="summaryChanges" class="stat-change" :class="`change-${summaryChanges.expenses.tone}`">
                    {{ summaryChanges.expenses.text }}
                </span>

                <span class="stat-description">
                    Dinero gastado durante el periodo
                </span>
            </article>

            <!-- Ahorro neto. -->
            <article class="stat-card stat-savings">
                <div class="stat-card-top">
                    <span class="stat-label">Ahorro neto</span>
                    <span class="stat-icon">€</span>
                </div>

                <strong>{{ formatCurrency(totalSavings) }}</strong>

                <span v-if="summaryChanges" class="stat-change" :class="`change-${summaryChanges.savings.tone}`">
                    {{ summaryChanges.savings.text }}
                </span>

                <span class="stat-description">
                    Diferencia entre ingresos y gastos
                </span>
            </article>

            <!-- Porcentaje de ahorro. -->
            <article class="stat-card stat-rate">
                <div class="stat-card-top">
                    <span class="stat-label">Tasa de ahorro</span>
                    <span class="stat-icon">%</span>
                </div>

                <strong>{{ savingsPercentage.toFixed(1) }}%</strong>

                <span v-if="summaryChanges?.rate" class="stat-change" :class="`change-${summaryChanges.rate.tone}`">
                    {{ summaryChanges.rate.text }}
                </span>

                <span class="stat-description">
                    Porcentaje de ingresos ahorrado
                </span>
            </article>

        </section>


        <!-- Periodo con el que se comparan los indicadores. -->
        <p v-if="comparison && !loading && transactions.length > 0" class="comparison-note">
            <template v-if="summaryChanges">
                Comparado con {{ comparison.name }}<template v-if="comparison.lastDay">, hasta el día {{ comparison.lastDay }}</template>.
            </template>
            <template v-else>
                No hay movimientos en {{ comparison.name }}<template v-if="comparison.lastDay"> hasta el día {{ comparison.lastDay }}</template> para comparar.
            </template>
        </p>

        <!-- Distribución de los gastos por categorías. -->
        <section class="category-chart">

            <div class="chart-header">
                <div>
                    <h3>Gastos por categoría</h3>
                    <p>Distribución de tus gastos durante el periodo seleccionado</p>
                </div>

                <strong>{{ formatCurrency(totalExpenses) }}</strong>
            </div>

            <!-- Mensaje cuando no hay gastos registrados. -->
            <div v-if="expensesByCategory.length === 0" class="chart-empty">
                No hay gastos para mostrar en este periodo.
            </div>

            <template v-else>

                <!-- Barra horizontal con la distribución de los gastos. -->
                <div class="category-bar">
                    <div v-for="category in expensesByCategory" :key="category.id" class="category-bar-segment" :style="{
                        width: `${category.percentage}%`,
                        backgroundColor: category.color
                    }" :title="`${category.name}: ${category.percentage.toFixed(1)}%`"></div>
                </div>

                <!-- Desglose individual de cada categoría. -->
                <div class="category-list">

                    <div v-for="category in expensesByCategory" :key="category.id" class="category-row">
                        <div class="category-information">
                            <span class="category-dot" :style="{ backgroundColor: category.color }"></span>

                            <span class="category-name">
                                {{ category.name }}
                            </span>
                        </div>

                        <div class="category-values">
                            <strong>{{ formatCurrency(category.total) }}</strong>
                            <span>{{ category.percentage.toFixed(1) }}%</span>
                        </div>
                    </div>

                </div>

            </template>

        </section>


        <!-- Cambios en el gasto de cada categoría. -->
        <section v-if="comparison && summaryChanges && categoryChanges.length > 0" class="category-chart">

            <div class="chart-header">
                <div>
                    <h3>Cambios respecto a {{ comparison.name }}</h3>
                    <p>
                        Diferencia de gasto por categoría<template v-if="comparison.lastDay">, hasta el día {{ comparison.lastDay }} de cada mes</template>
                    </p>
                </div>
            </div>

            <ul class="change-list">
                <li v-for="category in categoryChanges" :key="category.id" class="change-row">
                    <div class="category-information">
                        <span class="category-dot" :style="{ backgroundColor: category.color }"></span>

                        <span class="category-name">{{ category.name }}</span>
                    </div>

                    <span class="change-amounts">
                        {{ formatCurrency(category.previous) }} → {{ formatCurrency(category.current) }}
                    </span>

                    <span class="change-text" :class="`change-${category.change.tone}`">
                        {{ category.change.text }}
                    </span>
                </li>
            </ul>

        </section>


        <!-- Evolución mensual de ingresos y gastos. -->
        <section class="evolution-chart">

            <div class="chart-header">
                <div>
                    <h3>Evolución mensual</h3>
                    <p>Comparativa de ingresos y gastos de los últimos 6 meses</p>
                </div>
            </div>

            <!-- Leyenda del gráfico. -->
            <div class="evolution-legend">
                <div>
                    <span class="legend-dot legend-income"></span>
                    <span>Ingresos</span>
                </div>

                <div>
                    <span class="legend-dot legend-expenses"></span>
                    <span>Gastos</span>
                </div>
            </div>

            <!-- Gráfico de barras. -->
            <div class="evolution-bars">

                <div v-for="month in monthlyEvolution" :key="month.key" class="evolution-month">
                    <!-- Valores del mes. -->
                    <div class="evolution-values">
                        <span>{{ formatCurrency(month.income) }}</span>
                        <span>{{ formatCurrency(month.expenses) }}</span>
                    </div>

                    <!-- Barras de ingresos y gastos. -->
                    <div class="bars-container">

                        <div class="evolution-bar bar-income" :style="{
                            '--bar-size': `${(month.income / maxMonthlyAmount) * 100}%`
                        }" :title="`Ingresos: ${formatCurrency(month.income)}`"></div>

                        <div class="evolution-bar bar-expenses" :style="{
                            '--bar-size': `${(month.expenses / maxMonthlyAmount) * 100}%`
                        }" :title="`Gastos: ${formatCurrency(month.expenses)}`"></div>

                    </div>

                    <!-- Nombre del mes. -->
                    <span class="evolution-month-label">
                        {{ month.label }}
                    </span>
                </div>

            </div>

        </section>


        <!-- Categorías con mayor gasto. -->
        <section class="top-categories">

            <div class="chart-header">
                <div>
                    <h3>Mayores gastos</h3>
                    <p>Las categorías en las que más dinero has gastado</p>
                </div>
            </div>

            <div v-if="topExpenseCategories.length === 0" class="chart-empty">
                Todavía no hay gastos registrados en este periodo.
            </div>

            <div v-else class="top-categories-content">

                <!-- Categoría con mayor gasto. -->
                <div v-if="highestExpenseCategory" class="highest-category">

                    <span class="highest-label">MAYOR GASTO</span>

                    <div class="highest-information">
                        <span class="category-dot" :style="{
                            backgroundColor: highestExpenseCategory.color
                        }"></span>

                        <strong>{{ highestExpenseCategory.name }}</strong>
                    </div>

                    <strong class="highest-amount">
                        {{ formatCurrency(highestExpenseCategory.total) }}
                    </strong>

                    <span class="highest-percentage">
                        {{ highestExpenseCategory.percentage.toFixed(1) }}% del gasto total
                    </span>

                </div>

                <!-- Ranking de las tres categorías principales. -->
                <div class="category-ranking">

                    <div v-for="(category, index) in topExpenseCategories" :key="category.id" class="ranking-row">

                        <span class="ranking-position">
                            {{ index + 1 }}
                        </span>

                        <div class="ranking-information">
                            <div class="ranking-name">
                                <span class="category-dot" :style="{ backgroundColor: category.color }"></span>

                                <strong>{{ category.name }}</strong>
                            </div>

                            <div class="ranking-progress">
                                <div class="ranking-progress-fill" :style="{
                                    width: `${category.percentage}%`,
                                    backgroundColor: category.color
                                }"></div>
                            </div>
                        </div>

                        <div class="ranking-amount">
                            <strong>{{ formatCurrency(category.total) }}</strong>
                            <span>{{ category.percentage.toFixed(1) }}%</span>
                        </div>

                    </div>

                </div>

            </div>

        </section>



        <!-- Mensaje mientras se cargan los datos. -->
        <div v-if="loading" class="statistics-loading">
            Cargando estadísticas...
        </div>

        <!-- Mensaje cuando el periodo no tiene movimientos. -->
        <div v-else-if="monthlyTransactions.length === 0" class="statistics-empty">
            No hay movimientos registrados durante este periodo.
        </div>

        <!-- Notificaciones personalizadas. -->
        <ToastMessage v-model="showToast" :message="toastMessage" :type="toastType" />

    </main>
</template>

<style scoped>
/* Contenedor principal de estadísticas. */
.statistics-page {
    padding: 32px;
    width: 100%;
    box-sizing: border-box;
}

/* Cabecera: título a la izquierda y periodo a la derecha. */
.statistics-header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 24px;
    margin-bottom: 28px;
}

/* Título y descripción. */
.statistics-welcome h2 {
    margin: 0 0 8px;
    color: var(--color-text);
    font-size: 20px;
    font-weight: 700;
}

.statistics-welcome p {
    margin: 0;
    color: var(--color-text-secondary);
    font-size: 14px;
}

/* Selector del periodo. */
.month-selector {
    display: flex;
    flex-direction: column;
    gap: 7px;
    min-width: 190px;
}

.month-selector label {
    color: var(--color-text-secondary);
    font-size: 12px;
    font-weight: 600;
}

.month-selector input {
    width: 190px;
    padding: 10px 12px;
    border: 1px solid var(--color-border);
    border-radius: 9px;
    background: var(--color-surface);
    color: var(--color-text);
    font: inherit;
    font-size: 13px;
    outline: none;
    transition: border-color 0.2s ease;
}

.month-selector input:focus {
    border-color: var(--color-primary);
}

/* Distribución de las tarjetas. */
.statistics-summary {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
}

/* Diseño general de cada tarjeta. */
.stat-card {
    display: flex;
    flex-direction: column;
    gap: 13px;
    min-width: 0;
    min-height: 145px;
    padding: 20px;
    border: 1px solid var(--color-border);
    border-radius: 12px;
    border-top: 3px solid transparent;
    background: var(--color-surface);
    transition: box-shadow 0.2s ease, transform 0.2s ease;
}

.stat-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 5px 16px rgba(0, 0, 0, 0.05);
}

/* Parte superior de las tarjetas. */
.stat-card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
}

.stat-label {
    color: var(--color-text-secondary);
    font-size: 12px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.4px;
}

/* Iconos de los indicadores. */
.stat-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 34px;
    height: 34px;
    border-radius: 9px;
    font-size: 18px;
    font-weight: 700;
}

/* Valores principales. */
.stat-card>strong {
    color: var(--color-text);
    font-size: 23px;
    font-weight: 700;
    line-height: 1.3;
    overflow-wrap: anywhere;
}

/* Descripciones secundarias. */
.stat-description {
    color: var(--color-text-secondary);
    font-size: 12px;
    line-height: 1.4;
}

/* Colores de ingresos. */
.stat-income {
    border-top-color: #16a36a;
}

.stat-income .stat-icon {
    background: rgba(22, 163, 106, 0.11);
    color: #16a36a;
}

/* Colores de gastos. */
.stat-expenses {
    border-top-color: #e05252;
}

.stat-expenses .stat-icon {
    background: rgba(224, 82, 82, 0.11);
    color: #e05252;
}

/* Colores de ahorro. */
.stat-savings {
    border-top-color: #3b82f6;
}

.stat-savings .stat-icon {
    background: rgba(59, 130, 246, 0.11);
    color: #3b82f6;
}

/* Colores de la tasa de ahorro. */
.stat-rate {
    border-top-color: #a855f7;
}

.stat-rate .stat-icon {
    background: rgba(168, 85, 247, 0.11);
    color: #a855f7;
}

/* Mensajes de carga y ausencia de movimientos. */
.statistics-loading,
.statistics-empty {
    margin-top: 20px;
    padding: 18px;
    border: 1px solid var(--color-border);
    border-radius: 12px;
    background: var(--color-surface);
    color: var(--color-text-secondary);
    font-size: 13px;
    text-align: center;
}

/* Pantallas medianas. */
@media (max-width: 1100px) {
    .statistics-summary {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}

/* Móviles y pantallas pequeñas. */
@media (max-width: 650px) {
    .statistics-page {
        padding: 20px;
    }

    .statistics-header {
        align-items: stretch;
        flex-direction: column;
        gap: 20px;
    }

    .month-selector,
    .month-selector input {
        width: 100%;
    }

    .statistics-summary {
        grid-template-columns: 1fr;
    }

    .stat-card {
        min-height: 130px;
    }
}


/* Panel del gráfico de gastos por categorías. */
.category-chart {
    margin-top: 24px;
    padding: 24px;
    border: 1px solid var(--color-border);
    border-radius: 12px;
    background: var(--color-surface);
}

/* Cabecera del gráfico. */
.chart-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 25px;
}

.chart-header h3 {
    margin: 0 0 7px;
    color: var(--color-text);
    font-size: 16px;
    font-weight: 700;
}

.chart-header p {
    margin: 0;
    color: var(--color-text-secondary);
    font-size: 13px;
}

.chart-header>strong {
    color: var(--color-text);
    font-size: 19px;
}

/* Barra horizontal de distribución. */
.category-bar {
    display: flex;
    width: 100%;
    height: 14px;
    overflow: hidden;
    border-radius: 20px;
    background: var(--color-border);
}

.category-bar-segment {
    height: 100%;
    min-width: 2px;
    transition: width 0.3s ease;
}

/* Listado de categorías. */
.category-list {
    display: flex;
    flex-direction: column;
    gap: 17px;
    margin-top: 25px;
}

/* Fila individual de categoría. */
.category-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
}

/* Nombre y punto de color. */
.category-information {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
}

.category-dot {
    width: 11px;
    height: 11px;
    flex-shrink: 0;
    border-radius: 50%;
}

.category-name {
    color: var(--color-text);
    font-size: 13px;
    font-weight: 500;
}

/* Importe y porcentaje. */
.category-values {
    display: flex;
    align-items: center;
    gap: 20px;
    flex-shrink: 0;
}

.category-values strong {
    color: var(--color-text);
    font-size: 13px;
}

.category-values span {
    min-width: 48px;
    color: var(--color-text-secondary);
    font-size: 12px;
    text-align: right;
}

/* Mensaje cuando no hay datos. */
.chart-empty {
    padding: 25px 10px;
    color: var(--color-text-secondary);
    font-size: 13px;
    text-align: center;
}

/* Adaptación a móviles. */
@media (max-width: 650px) {
    .category-chart {
        padding: 18px;
    }

    .chart-header {
        align-items: flex-start;
        flex-direction: column;
        gap: 12px;
    }

    .category-values {
        gap: 10px;
    }
}


/* Panel de evolución mensual. */
.evolution-chart {
    margin-top: 24px;
    padding: 24px;
    border: 1px solid var(--color-border);
    border-radius: 12px;
    background: var(--color-surface);
}

/* Leyenda de ingresos y gastos. */
.evolution-legend {
    display: flex;
    align-items: center;
    gap: 22px;
    margin-bottom: 20px;
}

.evolution-legend>div {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--color-text-secondary);
    font-size: 12px;
}

.legend-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
}

.legend-income {
    background: #16a36a;
}

.legend-expenses {
    background: #e05252;
}

/* Distribución de los seis meses. */
.evolution-bars {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 14px;
    min-height: 240px;
    padding-top: 10px;
}

/* Cada columna mensual. */
.evolution-month {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 0;
}

/* Importes situados encima de las barras. */
.evolution-values {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    min-height: 32px;
    color: var(--color-text-secondary);
    font-size: 9px;
}

/* Zona de las barras. */
.bars-container {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    gap: 7px;
    width: 100%;
    height: 165px;
    margin-top: 8px;
    border-bottom: 1px solid var(--color-border);
}

/* Barras individuales. */
.evolution-bar {
    width: 24px;
    max-width: 35%;
    height: var(--bar-size);
    min-height: 2px;
    border-radius: 5px 5px 0 0;
    transition: height 0.3s ease, opacity 0.2s ease;
}

.evolution-bar:hover {
    opacity: 0.75;
}

.bar-income {
    background: #16a36a;
}

.bar-expenses {
    background: #e05252;
}

/* Etiqueta del mes. */
.evolution-month-label {
    margin-top: 10px;
    color: var(--color-text-secondary);
    font-size: 12px;
    text-transform: capitalize;
}

/* Adaptación a pantallas pequeñas. */
@media (max-width: 650px) {
    .evolution-chart {
        padding: 18px;
    }

    .evolution-bars {
        gap: 5px;
        min-height: 210px;
    }

    .bars-container {
        height: 140px;
        gap: 4px;
    }

    .evolution-bar {
        width: 16px;
    }

    .evolution-values {
        font-size: 8px;
    }

    .evolution-month-label {
        font-size: 10px;
    }
}


/* Panel de categorías con mayor gasto. */
.top-categories {
    display: grid;
    grid-template-columns: 1fr;
    gap: 20px;
    margin-top: 24px;
    padding: 24px;
    border: 1px solid var(--color-border);
    border-radius: 12px;
    background: var(--color-surface);
}

/* Distribución del contenido. */
.top-categories-content {
    display: grid;
    grid-template-columns: minmax(200px, 0.8fr) 1.5fr;
    gap: 30px;
}

/* Tarjeta destacada de la categoría principal. */
.highest-category {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 14px;
    padding: 22px;
    border: 1px solid var(--color-border);
    border-radius: 11px;
    background: var(--color-background);
}

.highest-label {
    color: var(--color-text-secondary);
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.8px;
}

.highest-information {
    display: flex;
    align-items: center;
    gap: 9px;
    color: var(--color-text);
    font-size: 15px;
}

.highest-amount {
    color: var(--color-text);
    font-size: 26px;
}

.highest-percentage {
    color: var(--color-text-secondary);
    font-size: 12px;
}

/* Listado del ranking. */
.category-ranking {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 22px;
}

/* Fila de cada posición. */
.ranking-row {
    display: flex;
    align-items: center;
    gap: 14px;
}

.ranking-position {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 30px;
    height: 30px;
    border-radius: 9px;
    background: var(--color-background);
    color: var(--color-text-secondary);
    font-size: 12px;
    font-weight: 700;
}

.ranking-information {
    flex: 1;
    min-width: 0;
}

.ranking-name {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 9px;
    color: var(--color-text);
    font-size: 13px;
}

/* Barra de porcentaje de cada categoría. */
.ranking-progress {
    width: 100%;
    height: 7px;
    overflow: hidden;
    border-radius: 10px;
    background: var(--color-border);
}

.ranking-progress-fill {
    height: 100%;
    border-radius: 10px;
    transition: width 0.3s ease;
}

/* Importes del ranking. */
.ranking-amount {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 4px;
    min-width: 90px;
}

.ranking-amount strong {
    color: var(--color-text);
    font-size: 13px;
}

.ranking-amount span {
    color: var(--color-text-secondary);
    font-size: 11px;
}

/* Adaptación a pantallas medianas y móviles. */
@media (max-width: 900px) {
    .top-categories-content {
        grid-template-columns: 1fr;
    }
}

@media (max-width: 650px) {
    .top-categories {
        padding: 18px;
    }

    .ranking-row {
        gap: 9px;
    }

    .ranking-amount {
        min-width: 75px;
    }

    .ranking-amount strong {
        font-size: 11px;
    }
}

/* En móviles, cada mes ocupa una fila con barras horizontales e importes legibles. */
@media (max-width: 650px) {
    .evolution-bars {
        grid-template-columns: minmax(0, 1fr);
        gap: 18px;
        min-height: 0;
    }

    .evolution-month {
        display: grid;
        grid-template-columns: 40px minmax(0, 1fr) auto;
        gap: 10px;
    }

    .evolution-month-label {
        order: -1;
        margin-top: 0;
        font-size: 13px;
    }

    .bars-container {
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
        height: auto;
        margin-top: 0;
        border-bottom: none;
    }

    .evolution-values {
        order: 1;
        align-items: flex-end;
        gap: 2px;
        min-height: 0;
        font-size: 12px;
        line-height: 16px;
        white-space: nowrap;
    }

    .evolution-bar {
        width: var(--bar-size);
        max-width: 100%;
        min-width: 2px;
        height: 10px;
        border-radius: 0 5px 5px 0;
    }
}

/* Comparación con el mes anterior. */
.stat-change {
    font-size: 12px;
    font-weight: 600;
}

.change-good {
    color: #16a36a;
}

.change-bad {
    color: #e05252;
}

.change-neutral {
    color: var(--color-text-secondary);
}

.comparison-note {
    margin: 14px 0 0;
    color: var(--color-text-secondary);
    font-size: 13px;
}

.change-list {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 0;
    margin: 0;
    list-style: none;
}

.change-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto 210px;
    align-items: center;
    gap: 6px 20px;
    font-size: 13px;
}

.change-amounts {
    color: var(--color-text-secondary);
    white-space: nowrap;
}

.change-text {
    font-weight: 600;
    text-align: right;
}

@media (max-width: 650px) {
    /* Cada categoría ocupa dos líneas: el nombre arriba y los importes debajo. */
    .change-row {
        grid-template-columns: minmax(0, 1fr) auto;
    }

    .change-row .category-information {
        grid-column: 1 / -1;
    }

    .change-amounts {
        font-size: 12px;
        white-space: normal;
    }
}
</style>
