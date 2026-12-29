<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

// Importamos los servicios para obtener categorías y presupuestos.
import { getCategories, type Category } from '@/services/categoryService'

// Importamos las funciones necesarias para gestionar presupuestos.
import {
    getBudgets,
    createBudget,
    copyPreviousBudgets,
    updateBudget,
    deleteBudget,
    type Budget,
    type BudgetData
} from '@/services/budgetService'

// Importamos el diálogo reutilizable de confirmación.
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'

// Importamos el componente reutilizable de notificaciones.
import ToastMessage from '@/components/common/ToastMessage.vue'

// Importamos el estado de autenticación del usuario.
import { useAuth } from '@/composables/useAuth'

// Importamos la función que obtiene el mes actual.
import { getCurrentMonth } from '@/utils/date'

// Comprobamos si el usuario ha iniciado sesión como administrador.
const { isAdmin } = useAuth()

// Guardamos las categorías y presupuestos recibidos desde la API.
const categories = ref<Category[]>([])
const budgets = ref<Budget[]>([])

// Controlamos el mes seleccionado.
const selectedMonth = ref(getCurrentMonth())

// Indicamos si la información está cargando.
const loading = ref(false)

// Guardamos posibles mensajes de error.
const errorMessage = ref('')

// Controlamos los datos del formulario de creación.
const selectedCategoryId = ref<number | null>(null)
const monthlyLimit = ref<number | null>(null)

// Controlamos la visibilidad de la ventana de confirmación.
const showDeleteDialog = ref(false)

// Guardamos el identificador del presupuesto que queremos eliminar.
const budgetToDelete = ref<number | null>(null)

// Indicamos si estamos guardando un presupuesto.
const saving = ref(false)

// Guardamos el identificador del presupuesto que estamos editando.
const editingBudgetId = ref<number | null>(null)

// Guardamos el nuevo límite durante la edición.
const editedLimit = ref<number | null>(null)

// Controlamos la visibilidad de las notificaciones.
const showToast = ref(false)

// Guardamos el texto de la notificación.
const toastMessage = ref('')

// Definimos si la notificación es de éxito o de error.
const toastType = ref<'success' | 'error'>('success')

// Mostramos una notificación en pantalla.
function showNotification(message: string, type: 'success' | 'error') {
    toastMessage.value = message
    toastType.value = type
    showToast.value = false

    // Esperamos al siguiente ciclo para reiniciar la notificación.
    setTimeout(() => {
        showToast.value = true
    }, 50)
}

// Obtenemos las categorías de gasto, incluidas las subcategorías.
const expenseCategories = computed(() =>
    categories.value.filter(category => category.type === 'expense')
)

// Calculamos el total de los presupuestos del mes. Si una categoría principal tiene presupuesto,
// ya incluye el de sus subcategorías, así que no lo sumamos dos veces.
const totalBudget = computed(() => {
    const budgetedIds = new Set(budgets.value.map(budget => Number(budget.category_id)))

    return budgets.value.reduce((total, budget) => {
        const category = categories.value.find(
            item => Number(item.id) === Number(budget.category_id)
        )
        const parentId = category?.parent_id

        if (parentId && budgetedIds.has(Number(parentId))) return total

        return total + budget.monthly_limit
    }, 0)
})

// Formateamos las cantidades como euros.
function formatCurrency(amount: number): string {
    return new Intl.NumberFormat('es-ES', {
        style: 'currency',
        currency: 'EUR',
    }).format(amount)
}

// Limitamos la anchura de la barra entre el 0% y el 100%.
function getProgressWidth(percentage: number): string {
    return `${Math.min(Math.max(percentage, 0), 100)}%`
}

// Cambiamos el color de la barra según el gasto realizado.
function getProgressClass(percentage: number): string {
    if (percentage > 100) {
        return 'progress-over'
    }

    if (percentage >= 75) {
        return 'progress-warning'
    }

    return 'progress-normal'
}

// Obtenemos las categorías y los presupuestos del mes seleccionado.
async function loadData() {
    loading.value = true
    errorMessage.value = ''

    try {
        const [categoriesData, budgetsData] = await Promise.all([
            getCategories(),
            getBudgets(selectedMonth.value)
        ])

        categories.value = categoriesData
        budgets.value = budgetsData
    } catch (error) {
        console.error('Error al cargar los presupuestos:', error)
        errorMessage.value = 'No se pudieron cargar los presupuestos.'
    } finally {
        loading.value = false
    }
}

// Recargamos los presupuestos cuando cambia el mes.
function changeMonth() {
    loadData()
}

// Creamos un nuevo presupuesto utilizando los datos del formulario.
async function handleCreateBudget() {
    if (!isAdmin.value) return

    // Comprobamos que se hayan introducido todos los datos.
    if (!selectedCategoryId.value || !monthlyLimit.value || monthlyLimit.value <= 0) {
        showNotification('Selecciona una categoría e introduce un límite válido.', 'error')
        return
    }

    // Preparamos los datos que enviaremos al backend.
    const budgetData: BudgetData = {
        category_id: selectedCategoryId.value,
        budget_month: selectedMonth.value,
        monthly_limit: monthlyLimit.value
    }

    saving.value = true
    errorMessage.value = ''

    try {
        // Guardamos el presupuesto en Postgre.
        await createBudget(budgetData)

        // Actualizamos el listado para mostrar el nuevo presupuesto.
        await loadData()

        // Limpiamos los datos del formulario.
        selectedCategoryId.value = null
        monthlyLimit.value = null

        // Mostramos un mensaje de confirmación.
        showNotification('Presupuesto creado correctamente.', 'success')
    } catch (error) {
        console.error('Error al crear el presupuesto:', error)

        showNotification(
            error instanceof Error ? error.message : 'No se pudo crear el presupuesto.',
            'error',
        )
    } finally {
        saving.value = false
    }
}

// Indicamos si estamos copiando los presupuestos del mes anterior.
const copying = ref(false)

// Obtenemos el nombre del mes anterior al seleccionado, por ejemplo "noviembre de 2026".
const previousMonthName = computed(() => {
    const [year, month] = selectedMonth.value.split('-').map(Number)

    if (!year || !month) return ''

    return new Intl.DateTimeFormat('es-ES', {
        month: 'long',
        year: 'numeric',
    }).format(new Date(year, month - 2, 1))
})

// Copiamos los presupuestos del mes anterior sin modificar los que ya existen.
async function handleCopyBudgets() {
    if (!isAdmin.value || copying.value) return

    copying.value = true

    try {
        const message = await copyPreviousBudgets(selectedMonth.value)

        await loadData()
        showNotification(message, 'success')
    } catch (error) {
        console.error('Error al copiar los presupuestos:', error)

        showNotification(
            error instanceof Error ? error.message : 'No se pudieron copiar los presupuestos.',
            'error',
        )
    } finally {
        copying.value = false
    }
}

// Activamos el modo edición de un presupuesto.
function startEditing(budget: Budget) {
    if (!isAdmin.value) return

    editingBudgetId.value = budget.id
    editedLimit.value = budget.monthly_limit

}

// Cancelamos la edición del presupuesto.
function cancelEditing() {
    if (!isAdmin.value) return

    editingBudgetId.value = null
    editedLimit.value = null
}

// Guardamos el nuevo límite del presupuesto.
async function handleUpdateBudget(id: number) {
    if (!isAdmin.value) return

    // Comprobamos que el límite sea válido.
    if (!editedLimit.value || editedLimit.value <= 0) {
        showNotification('Introduce un límite mensual válido.', 'error')
        return
    }

    try {
        // Actualizamos el presupuesto en Postgre.
        await updateBudget(id, editedLimit.value)

        // Salimos del modo edición.
        cancelEditing()

        // Actualizamos el listado.
        await loadData()

        showNotification('Presupuesto actualizado correctamente.', 'success')
    } catch (error) {
        console.error('Error al actualizar el presupuesto:', error)

        showNotification(
            error instanceof Error ? error.message : 'No se pudo actualizar el presupuesto.',
            'error',
        )
    }
}

// Abrimos la ventana de confirmación para eliminar un presupuesto.
function handleDeleteBudget(id: number) {
    if (!isAdmin.value) return

    budgetToDelete.value = id
    showDeleteDialog.value = true
}

// Eliminamos el presupuesto después de confirmar la acción.
async function confirmDeleteBudget() {
    if (!isAdmin.value) return

    // Comprobamos que existe un presupuesto seleccionado.
    if (budgetToDelete.value === null) {
        return
    }

    try {
        // Eliminamos el presupuesto en Postgre.
        await deleteBudget(budgetToDelete.value)

        // Actualizamos el listado.
        await loadData()

        showNotification('Presupuesto eliminado correctamente.', 'success')
    } catch (error) {
        console.error('Error al eliminar el presupuesto:', error)

        showNotification(
            error instanceof Error ? error.message : 'No se pudo eliminar el presupuesto.',
            'error',
        )
    } finally {
        // Limpiamos el presupuesto seleccionado.
        budgetToDelete.value = null
    }
}

// Cargamos la información al entrar en la página.
onMounted(() => {
    loadData()
})
</script>

<template>
    <div class="budgets-page">
        <!-- Cabecera de la página -->
        <div class="page-intro">
            <div>
                <h2>Presupuestos</h2>
                <p>Controla los límites de gasto de cada mes.</p>
            </div>
        </div>

        <!-- Selector del mes -->
        <section class="budget-filters">
            <label for="budget-month">Mes del presupuesto</label>

            <input id="budget-month" v-model="selectedMonth" type="month" @change="changeMonth" />

            <!-- Copia los presupuestos que falten del mes anterior. -->
            <button v-if="isAdmin && previousMonthName" class="copy-button" type="button" :disabled="copying || loading"
                @click="handleCopyBudgets">
                {{ copying ? 'Copiando...' : `Copiar los de ${previousMonthName}` }}
            </button>
        </section>


        <!-- Formulario para crear un presupuesto. -->
        <section v-if="isAdmin" class="budget-form-panel">
            <h3>Nuevo presupuesto</h3>

            <form @submit.prevent="handleCreateBudget">
                <!-- Selección de la categoría de gasto. -->
                <div class="form-group">
                    <label for="budget-category">Categoría</label>

                    <select id="budget-category" v-model="selectedCategoryId" required>
                        <option :value="null" disabled>
                            Selecciona una categoría
                        </option>

                        <option v-for="category in expenseCategories" :key="category.id" :value="category.id">
                            {{ category.parent_id ? '↳ ' : '' }}{{ category.name }}
                        </option>
                    </select>
                </div>

                <!-- Introducción del límite mensual. -->
                <div class="form-group">
                    <label for="budget-limit">Límite mensual (€)</label>

                    <input id="budget-limit" v-model.number="monthlyLimit" type="number" min="0.01" step="0.01"
                        placeholder="Ej. 250" required />
                </div>

                <!-- Botón para guardar el presupuesto. -->
                <button type="submit" class="submit-button" :disabled="saving">
                    {{ saving ? 'Guardando...' : 'Guardar presupuesto' }}
                </button>
            </form>

        </section>


        <!-- Resumen del presupuesto -->
        <section class="budget-summary">
            <div>
                <span>Presupuesto total asignado</span>
                <h3>{{ formatCurrency(totalBudget) }}</h3>
            </div>
        </section>

        <!-- Mensaje de carga -->
        <p v-if="loading" class="status-message">
            Cargando presupuestos...
        </p>

        <!-- Mensaje de error -->
        <p v-else-if="errorMessage" class="error-message">
            {{ errorMessage }}
        </p>

        <!-- Listado de presupuestos -->
        <section v-else class="budget-list">
            <h3>Mis presupuestos</h3>

            <div v-if="budgets.length === 0" class="empty-state">
                <p>No tienes presupuestos para este mes.</p>

                <!-- Mostramos las categorías de gasto disponibles. -->
                <p v-if="expenseCategories.length > 0">
                    Tienes {{ expenseCategories.length }} categorías de gasto disponibles.
                </p>
            </div>

            <!-- Mostramos cada presupuesto con su seguimiento de gasto. -->
            <div v-for="budget in budgets" :key="budget.id" class="budget-item">
                <!-- Nombre y categoría del presupuesto. -->
                <div class="budget-category">
                    <span class="category-dot" :style="{ backgroundColor: budget.category_color }"></span>

                    <div>
                        <strong>{{ budget.category_name }}</strong>
                        <span>Límite mensual</span>
                    </div>
                </div>

                <!-- Información del gasto y progreso del presupuesto. -->
                <div class="budget-progress">

                    <!-- Mostramos el gasto realizado y el porcentaje utilizado. -->
                    <div class="budget-progress-header">
                        <span>
                            Gastado: {{ formatCurrency(budget.spent) }}
                        </span>

                        <strong>
                            {{ budget.percentage_used.toFixed(1) }} %
                        </strong>
                    </div>

                    <!-- Barra visual del porcentaje consumido. -->
                    <div class="progress-track">
                        <div class="progress-fill" :class="getProgressClass(budget.percentage_used)"
                            :style="{ width: getProgressWidth(budget.percentage_used) }"></div>
                    </div>

                    <!-- Dinero que queda disponible o importe excedido. -->
                    <div class="budget-progress-footer">
                        <span>
                            {{ budget.remaining >= 0 ? 'Restante' : 'Excedido' }}
                        </span>

                        <strong :class="{ 'remaining-over': budget.remaining < 0 }">
                            {{ formatCurrency(Math.abs(budget.remaining)) }}
                        </strong>
                    </div>
                </div>

                <!-- Acciones para editar o eliminar el presupuesto. -->
                <div v-if="isAdmin" class="budget-actions">

                    <!-- Campo de edición cuando seleccionamos un presupuesto. -->
                    <template v-if="editingBudgetId === budget.id">
                        <input v-model.number="editedLimit" type="number" min="0.01" step="0.01"
                            class="edit-limit-input" />

                        <button class="submit-button action-button" @click="handleUpdateBudget(budget.id)">
                            Guardar
                        </button>

                        <button class="cancel-button" @click="cancelEditing">
                            Cancelar
                        </button>
                    </template>

                    <!-- Botones normales cuando no estamos editando. -->
                    <template v-else>
                        <strong class="budget-amount">
                            {{ formatCurrency(budget.monthly_limit) }}
                        </strong>

                        <button class="edit-button" @click="startEditing(budget)">
                            Editar
                        </button>

                        <button class="delete-button" @click="handleDeleteBudget(budget.id)">
                            Eliminar
                        </button>
                    </template>

                </div>
            </div>
        </section>
    </div>
    <!-- Ventana personalizada para confirmar la eliminación. -->
    <ConfirmDialog v-if="isAdmin" v-model="showDeleteDialog" title="Eliminar presupuesto"
        message="¿Estás seguro de que quieres eliminar este presupuesto? Esta acción no se puede deshacer."
        confirm-text="Eliminar" cancel-text="Cancelar" @confirm="confirmDeleteBudget" />

    <!-- Notificaciones automáticas de éxito y error. -->
    <ToastMessage
        v-model="showToast"
        :message="toastMessage"
        :type="toastType"
    />
</template>


<style scoped>
/* Distribución general de la página. */
.budgets-page {
    padding: 32px;
}

/* Cabecera de la sección. */
.page-intro {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 24px;
    gap: 16px;
}

.page-intro h2 {
    margin: 0 0 8px;
    color: var(--color-text);
    font-size: 22px;
}

.page-intro p {
    margin: 0;
    color: var(--color-text-secondary);
    font-size: 14px;
}

/* Selector del mes. */
.budget-filters {
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 18px 24px;
    margin-bottom: 24px;
    border: 1px solid var(--color-border);
    border-radius: 12px;
    background-color: var(--color-surface);
}

.budget-filters label {
    color: var(--color-text);
    font-size: 13px;
    font-weight: 600;
}

.budget-filters input {
    min-height: 42px;
    padding: 10px 12px;
    border: 1px solid var(--color-border);
    border-radius: 8px;
    background-color: var(--color-background);
    color: var(--color-text);
    font-family: inherit;
    font-size: 13px;
}

.budget-filters input:focus {
    outline: 2px solid #16a36a;
    outline-offset: 1px;
}

/* Botón para copiar los presupuestos del mes anterior. */
.copy-button {
    min-height: 42px;
    padding: 10px 16px;
    margin-left: auto;
    border: 1px solid var(--color-border);
    border-radius: 8px;
    background-color: var(--color-surface);
    color: var(--color-text);
    font-family: inherit;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
}

.copy-button:hover:not(:disabled) {
    background-color: var(--color-hover);
}

.copy-button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
}

/* Panel del presupuesto total. */
.budget-summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 22px 24px;
    margin-bottom: 24px;
    border: 1px solid var(--color-border);
    border-radius: 12px;
    background-color: var(--color-surface);
}

.budget-summary span {
    color: var(--color-text-secondary);
    font-size: 13px;
}

.budget-summary h3 {
    margin: 10px 0 0;
    color: var(--color-text);
    font-size: 27px;
}

/* Panel del listado de presupuestos. */
.budget-list {
    padding: 24px;
    margin-bottom: 24px;
    border: 1px solid var(--color-border);
    border-radius: 12px;
    background-color: var(--color-surface);
}

.budget-list h3 {
    margin: 0 0 22px;
    color: var(--color-text);
    font-size: 17px;
}

/* Distribución de cada presupuesto en tres columnas. */
.budget-item {
    display: grid;
    grid-template-columns: minmax(130px, 0.8fr) minmax(220px, 1.5fr) auto;
    align-items: center;
    gap: 20px;
    padding: 18px 12px;
    border-bottom: 1px solid var(--color-border);
}

.budget-item:last-child {
    border-bottom: none;
}

/* Información de la categoría. */
.budget-category {
    display: flex;
    align-items: center;
    gap: 12px;
}

.category-dot {
    width: 12px;
    height: 12px;
    flex-shrink: 0;
    border-radius: 50%;
}

.budget-category div {
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.budget-category strong {
    color: var(--color-text);
    font-size: 13px;
}

.budget-category span:not(.category-dot) {
    color: var(--color-text-secondary);
    font-size: 12px;
}

/* Cantidad asignada al presupuesto. */
.budget-amount {
    color: var(--color-text);
    font-size: 13px;
    font-weight: 600;
}

/* Contenedor de la información del gasto. */
.budget-progress {
    display: flex;
    flex-direction: column;
    gap: 9px;
    min-width: 0;
}

/* Información superior de la barra. */
.budget-progress-header,
.budget-progress-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    font-size: 12px;
}

.budget-progress-header span,
.budget-progress-footer span {
    color: var(--color-text-secondary);
}

.budget-progress-header strong,
.budget-progress-footer strong {
    color: var(--color-text);
    font-weight: 600;
}

/* Indicamos visualmente cuando se ha superado el presupuesto. */
.budget-progress-footer .remaining-over {
    color: #dc2626;
}

/* Fondo de la barra de progreso. */
.progress-track {
    width: 100%;
    height: 9px;
    overflow: hidden;
    border-radius: 10px;
    background-color: var(--color-hover);
}

/* Parte de la barra que representa el gasto realizado. */
.progress-fill {
    height: 100%;
    border-radius: 10px;
    transition: width 0.3s ease;
}

/* Colores según el porcentaje consumido. */
.progress-normal {
    background-color: #16a36a;
}

.progress-warning {
    background-color: #f59e0b;
}

.progress-over {
    background-color: #dc2626;
}

/* Estado sin presupuestos. */
.empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 35px 15px;
    text-align: center;
}

.empty-state p {
    margin-bottom: 6px;
    color: var(--color-text);
    font-size: 14px;
    font-weight: 600;
}

/* Mensajes de carga y error. */
.status-message {
    padding: 24px 0;
    color: var(--color-text-secondary);
    text-align: center;
}

.error-message {
    color: #dc5252;
    font-size: 12px;
}

/* Adaptación para móviles. */
@media (max-width: 700px) {
    .budgets-page {
        padding: 20px;
    }

    .page-intro {
        align-items: flex-start;
        flex-direction: column;
    }

    .budget-filters {
        align-items: flex-start;
        flex-direction: column;
    }

    .copy-button {
        width: 100%;
        margin-left: 0;
    }
}

/* Panel del formulario de presupuestos. */
.budget-form-panel {
    padding: 24px;
    margin-bottom: 24px;
    border: 1px solid var(--color-border);
    border-radius: 12px;
    background-color: var(--color-surface);
}

.budget-form-panel h3 {
    margin: 0 0 22px;
    color: var(--color-text);
    font-size: 17px;
}

/* Distribución de los campos del formulario. */
.budget-form-panel form {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 18px;
}

/* Agrupación de etiquetas y campos. */
.form-group {
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.form-group label {
    color: var(--color-text);
    font-size: 13px;
    font-weight: 600;
}

/* Estilos de los campos. */
.form-group input,
.form-group select {
    width: 100%;
    min-height: 42px;
    padding: 10px 12px;
    border: 1px solid var(--color-border);
    border-radius: 8px;
    background-color: var(--color-background);
    color: var(--color-text);
    font-family: inherit;
    font-size: 13px;
}

.form-group input:focus,
.form-group select:focus {
    outline: 2px solid #16a36a;
    outline-offset: 1px;
}

/* Botón para guardar. */
.submit-button {
    align-self: end;
    min-height: 42px;
    padding: 10px 18px;
    border: none;
    border-radius: 8px;
    background-color: #16a36a;
    color: #ffffff;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
}

.submit-button:hover {
    background-color: #128456;
}

.submit-button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
}

/* Adaptación del formulario para móviles. */
@media (max-width: 700px) {
    .budget-form-panel form {
        grid-template-columns: 1fr;
    }
}

/* Distribución de las acciones de cada presupuesto. */
.budget-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
}

/* Campo para modificar el límite mensual. */
.edit-limit-input {
    width: 110px;
    min-height: 34px;
    padding: 6px 9px;
    border: 1px solid var(--color-border);
    border-radius: 7px;
    background-color: var(--color-background);
    color: var(--color-text);
    font-family: inherit;
    font-size: 13px;
}

/* Botones de edición y eliminación. */
.edit-button,
.delete-button {
    padding: 6px 12px;
    border-radius: 7px;
    font-family: inherit;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
}

.edit-button {
    border: 1px solid var(--color-border);
    background-color: var(--color-surface);
    color: var(--color-text-secondary);
}

.edit-button:hover {
    background-color: var(--color-hover);
    color: var(--color-text);
}

.delete-button {
    border: 1px solid #dc2626;
    background-color: var(--color-surface);
    color: #dc2626;
}

.delete-button:hover {
    background-color: #dc2626;
    color: #ffffff;
}

/* Botones utilizados dentro de las acciones. */
.action-button {
    align-self: auto;
    min-height: 34px;
    padding: 6px 12px;
}

.cancel-button {
    min-height: 34px;
    padding: 6px 12px;
    border: 1px solid var(--color-border);
    border-radius: 7px;
    background-color: transparent;
    color: var(--color-text-secondary);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
}

.cancel-button:hover {
    background-color: var(--color-hover);
}

/* Adaptación de las acciones para móviles. */
@media (max-width: 700px) {

    /* Adaptamos cada presupuesto a pantallas pequeñas. */
    .budget-item {
        grid-template-columns: 1fr;
        align-items: stretch;
    }

    .budget-actions {
        width: 100%;
        flex-wrap: wrap;
        justify-content: flex-start;
    }
}
</style>
