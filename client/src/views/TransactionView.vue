<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

// Importamos el servicio y los tipos de categorías.
import { getCategories, type Category } from '@/services/categoryService'

// Importamos las operaciones y el tipo de transacción de nuestra API.
import {
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction as deleteTransactionApi,
  type Transaction,
  type TransactionData,
  type TransactionType
} from '@/services/transactionService'

// Importamos los componentes reutilizables de confirmación y notificaciones.
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import ToastMessage from '@/components/common/ToastMessage.vue'

// Importamos el estado de autenticación del usuario.
import { useAuth } from '@/composables/useAuth'

// Comprobamos si el usuario ha iniciado sesión como administrador.
const { isAdmin } = useAuth()

// Obtenemos la fecha actual en formato YYYY-MM-DD.
const now = new Date()
const today = [
  now.getFullYear(),
  String(now.getMonth() + 1).padStart(2, '0'),
  String(now.getDate()).padStart(2, '0'),
].join('-')

// Guardamos las categorías que recibimos desde Postgre.
const categories = ref<Category[]>([])

// Controlamos la carga y los posibles errores de la API.
const loadingCategories = ref(false)
const categoryError = ref('')

// Controlamos la carga y los posibles errores de las transacciones.
const loadingTransactions = ref(false)
const transactionError = ref('')

// Indicamos si estamos guardando para evitar movimientos duplicados.
const saving = ref(false)

// Controlamos la visibilidad de la ventana de confirmación.
const showDeleteDialog = ref(false)

// Guardamos el identificador de la transacción que queremos eliminar.
const transactionToDelete = ref<number | null>(null)

// Controlamos las notificaciones que aparecen al realizar acciones.
const showToast = ref(false)
const toastMessage = ref('')
const toastType = ref<'success' | 'error'>('success')

// Mostramos una notificación de éxito o de error.
function showNotification(message: string, type: 'success' | 'error' = 'success') {
  showToast.value = false
  toastMessage.value = message
  toastType.value = type

  // Damos un pequeño margen para reiniciar correctamente la animación.
  setTimeout(() => {
    showToast.value = true
  }, 50)
}

// Estado del formulario. v-model permitirá actualizar estos valores desde los campos.
const form = ref({
  description: '',
  amount: 0,
  type: 'expense' as TransactionType,
  categoryId: null as number | null,
  date: today,
})

// Guardamos el ID de la transacción que estamos editando. Si es null, significa que estamos
// creando una nueva.
const editingTransactionId = ref<number | null>(null)

// Mostramos únicamente las categorías correspondientes al tipo seleccionado.
const availableCategories = computed(() => {
  return categories.value.filter(
    (category) => category.type === form.value.type,
  )
})

// Identificamos las categorías que realmente se pueden seleccionar. Una categoría principal
// con subcategorías funciona como grupo.
const selectableCategories = computed(() => {
  return availableCategories.value.filter((category) => {
    // Las subcategorías siempre se pueden seleccionar.
    if (category.parent_id !== null) {
      return true
    }

    // Comprobamos si existen categorías hijas.
    const hasChildren = availableCategories.value.some(
      (child) => Number(child.parent_id) === category.id,
    )

    return !hasChildren
  })
})

// Lista de transacciones registradas durante esta sesión.
const transactions = ref<Transaction[]>([])

// Formateador para mostrar cantidades en euros.
const currencyFormatter = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
})

// Calculamos el número total de movimientos.
const totalTransactions = computed(() => transactions.value.length)

// Calculamos el balance de los movimientos registrados.
const balance = computed(() => {
  return transactions.value.reduce((total, transaction) => {
    // Los ingresos suman y los gastos restan.
    return transaction.type === 'income'
      ? total + transaction.amount
      : total - transaction.amount
  }, 0)
})

// Filtros del historial. Un valor vacío significa que no se filtra por ese campo.
const searchText = ref('')
const filterMonth = ref('')
const filterType = ref<TransactionType | ''>('')
const filterCategoryId = ref<number | null>(null)

// Comprobamos si hay algún filtro activo.
const hasFilters = computed(() =>
  searchText.value.trim() !== '' ||
  filterMonth.value !== '' ||
  filterType.value !== '' ||
  filterCategoryId.value !== null,
)

// Categorías del filtro: cada categoría principal seguida de sus subcategorías.
const filterCategories = computed(() => {
  const visible = categories.value.filter(
    (category) => filterType.value === '' || category.type === filterType.value,
  )

  return visible
    .filter((category) => category.parent_id === null)
    .flatMap((parent) => [
      parent,
      ...visible.filter((child) => Number(child.parent_id) === Number(parent.id)),
    ])
})

// Quitamos la categoría elegida si no corresponde al nuevo tipo.
watch(filterType, () => {
  const isAvailable = filterCategories.value.some(
    (category) => Number(category.id) === Number(filterCategoryId.value),
  )

  if (!isAvailable) filterCategoryId.value = null
})

// Ignoramos mayúsculas y acentos al buscar.
function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

// Aplicamos todos los filtros a la vez.
const filteredTransactions = computed(() => {
  // Cada palabra debe aparecer en la descripción o en la categoría, en cualquier orden.
  const words = normalizeText(searchText.value).split(/\s+/).filter(Boolean)
  const categoryId = filterCategoryId.value === null ? null : Number(filterCategoryId.value)

  return transactions.value.filter((transaction) => {
    if (filterType.value !== '' && transaction.type !== filterType.value) return false

    if (
      filterMonth.value !== '' &&
      transaction.transaction_date.substring(0, 7) !== filterMonth.value
    ) return false

    // Una categoría principal incluye también los movimientos de sus subcategorías.
    if (
      categoryId !== null &&
      Number(transaction.category_id) !== categoryId &&
      Number(transaction.category_parent_id) !== categoryId
    ) return false

    if (words.length === 0) return true

    const text = normalizeText(`${transaction.description} ${transaction.category_name}`)

    return words.every((word) => text.includes(word))
  })
})

// Calculamos los totales de los movimientos filtrados.
const filteredTotals = computed(() => {
  const totals = { income: 0, expense: 0 }

  for (const transaction of filteredTransactions.value) {
    totals[transaction.type] += transaction.amount
  }

  return totals
})

// Volvemos a mostrar todos los movimientos.
function clearFilters(): void {
  searchText.value = ''
  filterMonth.value = ''
  filterType.value = ''
  filterCategoryId.value = null
}

// Convertimos una cantidad a formato monetario español.
function formatCurrency(amount: number): string {
  return currencyFormatter.format(amount)
}

// Convertimos la fecha almacenada a un formato legible.
function formatDate(date: string): string {
  // Si no hay fecha, mostramos un guion.
  if (!date) return '-'

  // Extraemos únicamente la parte de la fecha.
  const dateOnly = date.substring(0, 10)

  // Construimos una fecha evitando problemas de zona horaria.
  const [year, month, day] = dateOnly.split('-').map(Number)

  // Comprobamos que los valores sean válidos.
  if (!year || !month || !day) return '-'

  // Mostramos la fecha en formato español.
  return new Intl.DateTimeFormat('es-ES').format(
    new Date(year, month - 1, day),
  )
}

// Consultamos las categorías al cargar la vista.
async function loadCategories(): Promise<void> {
  loadingCategories.value = true
  categoryError.value = ''

  try {
    // Obtenemos las categorías reales de Postgre.
    categories.value = await getCategories()

    // Seleccionamos la primera categoría por defecto, salvo que ya estemos editando.
    if (editingTransactionId.value === null) {
      form.value.categoryId = selectableCategories.value[0]?.id ?? null
    }
  } catch (error) {
    // Guardamos un mensaje si falla la comunicación con el backend.
    console.error('Error al cargar las categorías', error)
    categoryError.value = 'No se pudieron cargar las categorías.'
    showNotification(categoryError.value, 'error')
  } finally {
    loadingCategories.value = false
  }
}

// Consultamos las transacciones almacenadas en Postgre.
async function loadTransactions(): Promise<void> {
  loadingTransactions.value = true
  transactionError.value = ''

  try {
    // Recuperamos los movimientos desde nuestra API.
    transactions.value = await getTransactions()
  } catch (error) {
    console.error('Error al cargar las transacciones:', error)
    transactionError.value = 'No se pudieron cargar los movimientos. Los datos mostrados pueden no estar actualizados.'
  } finally {
    loadingTransactions.value = false
  }
}

// Cambiamos la categoría seleccionada cuando cambia el tipo de movimiento.
watch(
  () => form.value.type,
  () => {
    // Al editar, la categoría cargada ya corresponde al tipo y debemos conservarla.
    const isValidCategory = availableCategories.value.some(
      (category) => Number(category.id) === Number(form.value.categoryId),
    )

    if (isValidCategory) return

    form.value.categoryId =
      selectableCategories.value[0]?.id ?? null
  },
)

// Cargamos las categorías al entrar en la vista.
onMounted(() => {
  loadCategories()
  loadTransactions()
})

// Cargamos una transacción el formulario para poder editarla.
function startEditTransaction(transaction: Transaction) {
  if (!isAdmin.value) return

  // Guardamos el ID de la transacción que estamos modificando.
  editingTransactionId.value = transaction.id

  // Cargamos los datos actuales de la transacción.
  form.value.description = transaction.description
  form.value.amount = transaction.amount
  form.value.type = transaction.type
  form.value.categoryId = transaction.category_id

  // Recuperamos la fecha para evitar problemas de zona horaria.
  form.value.date = transaction.transaction_date.substring(0, 10)

  // Subimos la página para mostrar el formulario.
  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  })
}

// Cancelamos la edición y devolvemos el formulario a su estado inicial.
function cancelEditTransaction() {
  if (!isAdmin.value) return

  // Salimos del modo edición.
  editingTransactionId.value = null

  // Limpiamos los campos del formulario.
  form.value.description = ''
  form.value.amount = 0
  form.value.type = 'expense'
  form.value.categoryId = selectableCategories.value[0]?.id ?? null
  form.value.date = today
}

// Guardamos una transacción nueva o actualizamos una existente.
async function addTransaction(): Promise<void> {
  if (!isAdmin.value || saving.value) return

  // Validamos los campos obligatorios.
  if (
    !form.value.description.trim() ||
    form.value.amount <= 0 ||
    form.value.categoryId === null
  ) {
    showNotification('Completa todos los campos correctamente.', 'error')
    return
  }

  // Preparamos los datos que espera nuestra API.
  const transactionData: TransactionData = {
    description: form.value.description.trim(),
    amount: form.value.amount,
    type: form.value.type,
    category_id: form.value.categoryId,
    transaction_date: form.value.date,
  }

  saving.value = true

  try {
    // Comprobamos si estamos editando o creando una transacción.
    if (editingTransactionId.value !== null) {
      // Actualizamos la transacción existente en Postgre.
      await updateTransaction(
        editingTransactionId.value,
        transactionData,
      )
      showNotification('Transacción actualizada correctamente.', 'success')
    } else {
      // Creamos la transacción en Postgre.
      await createTransaction(transactionData)
      showNotification('Transacción creada correctamente.', 'success')
    }

    // Actualizamos el listado con los datos guardados.
    await loadTransactions()

    // Salimos del modo edición.
    editingTransactionId.value = null

    // Limpiamos el formulario después de guardar.
    form.value.description = ''
    form.value.amount = 0
    form.value.type = 'expense'
    form.value.categoryId = selectableCategories.value[0]?.id ?? null
    form.value.date = today
  } catch (error) {
    // Mostramos el error si no se pudo guardar.
    console.error('Error al crear la transacción:', error)
    showNotification(
      error instanceof Error ? error.message : 'No se pudo guardar la transacción.',
      'error',
    )
  } finally {
    saving.value = false
  }
}

// Abrimos la ventana de confirmación para eliminar una transacción.
function deleteTransaction(id: number) {
  if (!isAdmin.value) return

  transactionToDelete.value = id
  showDeleteDialog.value = true
}

// Eliminamos la transacción después de confirmar la acción.
async function confirmDeleteTransaction() {
  if (!isAdmin.value) return

  // Comprobamos que exista una transacción seleccionada.
  if (transactionToDelete.value === null) return

  try {
    // Eliminamos la transacción mediante nuestra API.
    await deleteTransactionApi(transactionToDelete.value)

    // Actualizamos el listado después de eliminar.
    await loadTransactions()
    showNotification('Transacción eliminada correctamente.', 'success')
  } catch (error) {
    // Mostramos el error mediante la notificación común.
    console.error('Error al eliminar la transacción:', error)
    showNotification(
      error instanceof Error ? error.message : 'No se pudo eliminar la transacción.',
      'error',
    )
  } finally {
    // Limpiamos la transacción seleccionada.
    transactionToDelete.value = null
  }
}
</script>

<template>
  <div class="transactions-page">

    <!-- Cabecera de la sección -->
    <section class="page-intro">
      <div>
        <h2>Transacciones</h2>
        <p>Controla tus ingresos y gastos personales.</p>
      </div>

      <div class="transaction-counter">
        {{ totalTransactions }} movimientos
      </div>
    </section>

    <!-- Resumen provisional del balance -->
    <section class="balance-panel">
      <div>
        <span>Balance de los movimientos registrados</span>
        <h3>{{ transactions.length === 0 && (loadingTransactions || transactionError) ? '—' : formatCurrency(balance) }}</h3>
      </div>
      <span class="balance-icon">💰</span>
    </section>

    <!-- Formulario para registrar movimientos -->
    <section v-if="isAdmin" class="transaction-form-panel">
      <h3>Añadir movimiento</h3>

      <form @submit.prevent="addTransaction">

        <!-- Selección entre ingreso y gasto -->
        <div class="form-group">
          <label for="transaction-type">Tipo de movimiento</label>

          <select id="transaction-type" v-model="form.type" required>
            <option value="expense">Gasto</option>
            <option value="income">Ingreso</option>
          </select>
        </div>

        <!-- Descripción del movimiento -->
        <div class="form-group">
          <label for="description">Descripción</label>

          <input id="description" v-model="form.description" type="text" placeholder="Ej. Compra supermercado"
            maxlength="100" required />
        </div>

        <!-- Cantidad económica -->
        <div class="form-group">
          <label for="amount">Cantidad (€)</label>

          <input id="amount" v-model.number="form.amount" type="number" min="0.01" step="0.01" placeholder="0,00"
            required />
        </div>



        <!-- Categoría del movimiento -->
        <div class="form-group">
          <label for="category">Categoría</label>

          <select id="category" v-model="form.categoryId"
            :disabled="loadingCategories || selectableCategories.length === 0" required>
            <!-- Mensaje mientras cargamos las categorías. -->
            <option v-if="loadingCategories" :value="null">
              Cargando categorías...
            </option>

            <!-- Mensaje cuando no existen categorías seleccionables. -->
            <option v-else-if="selectableCategories.length === 0" :value="null">
              No hay categorías disponibles
            </option>

            <!-- Recorremos las categorías principales. -->
            <template v-for="category in availableCategories.filter((item) => item.parent_id === null)"
              :key="category.id">
              <!-- Si tiene subcategorías, mostramos un grupo. -->
              <optgroup v-if="availableCategories.some(
                (child) => Number(child.parent_id) === category.id
              )" :label="category.name">
                <!-- Cada subcategoría será una opción seleccionable. -->
                <option v-for="child in availableCategories.filter(
                  (item) => Number(item.parent_id) === category.id
                )" :key="child.id" :value="child.id">
                  {{ child.name }}
                </option>
              </optgroup>

              <!-- Si no tiene subcategorías, será seleccionable directamente. -->
              <option v-else :value="category.id">
                {{ category.name }}
              </option>
            </template>
          </select>

          <!-- Mensaje de error si falla la conexión con el backend. -->
          <small v-if="categoryError" class="category-error">
            {{ categoryError }}
          </small>
        </div>



        <!-- Fecha del movimiento -->
        <div class="form-group">
          <label for="date">Fecha</label>

          <input id="date" v-model="form.date" type="date" required />
        </div>

        <!-- El texto cambia dependiendo de si creamos o editamos. -->
        <button class="submit-button" type="submit" :disabled="saving">
          {{ saving ? 'Guardando...' : editingTransactionId !== null ? 'Guardar cambios' : '+ Añadir movimiento' }}
        </button>

        <!-- Mostramos cancelar únicamente cuando estamos editando. -->
        <button v-if="editingTransactionId !== null" class="edit-button" type="button" @click="cancelEditTransaction">
          Cancelar
        </button>

      </form>
    </section>

    <!-- Historial de movimientos -->
    <section class="transactions-panel">
      <h3>Historial de movimientos</h3>

      <!-- Mensaje de error si no se han podido cargar los movimientos. -->
      <p v-if="transactionError" class="category-error" role="alert">
        {{ transactionError }}
        <button class="edit-button" type="button" @click="loadTransactions">Reintentar</button>
      </p>

      <p v-if="loadingTransactions && transactions.length === 0">Cargando movimientos...</p>

      <!-- Mensaje cuando todavía no existen movimientos -->
      <div v-else-if="transactions.length === 0 && !transactionError" class="empty-state">
        <span>📋</span>
        <p>Todavía no tienes movimientos registrados.</p>
        <small v-if="isAdmin">
          Añade tu primer ingreso o gasto utilizando el formulario.
        </small>
        <small v-else>
          Todavía no hay movimientos registrados.
        </small>
      </div>

      <!-- Buscador y filtros del historial. -->
      <div v-if="transactions.length > 0" class="history-filters">
        <div class="form-group filter-search">
          <label for="filter-search">Buscar</label>
          <input id="filter-search" v-model="searchText" type="search" placeholder="Descripción o categoría"
            autocomplete="off" />
        </div>

        <div class="form-group filter-month">
          <label for="filter-month">Mes</label>
          <input id="filter-month" v-model="filterMonth" type="month" />
        </div>

        <div class="form-group">
          <label for="filter-type">Tipo</label>
          <select id="filter-type" v-model="filterType">
            <option value="">Todos</option>
            <option value="expense">Gastos</option>
            <option value="income">Ingresos</option>
          </select>
        </div>

        <div class="form-group">
          <label for="filter-category">Categoría</label>
          <select id="filter-category" v-model="filterCategoryId">
            <option :value="null">Todas</option>
            <option v-for="category in filterCategories" :key="category.id" :value="category.id">
              {{ category.parent_id ? '↳ ' : '' }}{{ category.name }}
            </option>
          </select>
        </div>
      </div>

      <!-- Resumen de los resultados, visible solo al filtrar. -->
      <div v-if="hasFilters && transactions.length > 0" class="filter-summary">
        <p role="status">
          <strong>{{ filteredTransactions.length }} de {{ totalTransactions }} movimientos</strong>
          <span>Ingresos: {{ formatCurrency(filteredTotals.income) }}</span>
          <span>Gastos: {{ formatCurrency(filteredTotals.expense) }}</span>
        </p>

        <button class="edit-button" type="button" @click="clearFilters">
          Quitar filtros
        </button>
      </div>

      <p v-if="transactions.length > 0 && filteredTransactions.length === 0" class="no-results">
        Ningún movimiento coincide con los filtros.
      </p>

      <!-- Tabla que aparece cuando existen movimientos -->
      <div v-if="filteredTransactions.length > 0" class="table-container">
        <table>
          <thead>
            <tr>
              <th>Descripción</th>
              <th>Categoría</th>
              <th>Fecha</th>
              <th>Tipo</th>
              <th>Cantidad</th>
              <th v-if="isAdmin">Acciones</th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="transaction in filteredTransactions" :key="transaction.id">
              <td class="description-cell">{{ transaction.description }}</td>
              <td class="category-cell">{{ transaction.category_name }}</td>
              <td class="date-cell">{{ formatDate(transaction.transaction_date) }}</td>

              <td class="type-cell">
                <span class="type-badge" :class="transaction.type">
                  {{ transaction.type === 'income' ? 'Ingreso' : 'Gasto' }}
                </span>
              </td>

              <td class="amount-cell" :class="transaction.type">
                {{ transaction.type === 'income' ? '+' : '-' }}
                {{ formatCurrency(transaction.amount) }}
              </td>

              <td class="actions-cell">
                <!-- Botón para cargar la transacción en el formulario. -->
                <button v-if="isAdmin" class="edit-button" type="button" title="Editar movimiento"
                  @click="startEditTransaction(transaction)">
                  Editar
                </button>

                <!-- Botón para eliminar la transacción. -->
                <button v-if="isAdmin" class="delete-button" type="button" title="Eliminar movimiento"
                  @click="deleteTransaction(transaction.id)">
                  Eliminar
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

  </div>
  <!-- Ventana personalizada para confirmar la eliminación. -->
  <ConfirmDialog v-if="isAdmin" v-model="showDeleteDialog" title="Eliminar movimiento"
    message="¿Estás seguro de que quieres eliminar esta transacción? Esta acción no se puede deshacer."
    confirm-text="Eliminar" cancel-text="Cancelar" @confirm="confirmDeleteTransaction" />

  <!-- Notificación reutilizable para las operaciones de esta sección. -->
  <ToastMessage v-model="showToast" :message="toastMessage" :type="toastType" />
</template>

<style scoped>
/* Distribución general de la página */
.transactions-page {
  padding: 32px;
}

/* Cabecera de la sección */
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

/* Indicador del número de movimientos */
.transaction-counter {
  padding: 9px 14px;
  border-radius: 8px;
  background-color: var(--color-hover);
  color: var(--color-text-secondary);
  font-size: 13px;
}

/* Panel del balance */
.balance-panel {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 22px 24px;
  margin-bottom: 24px;
  border-radius: 12px;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
}

.balance-panel span {
  color: var(--color-text-secondary);
  font-size: 13px;
}

.balance-panel h3 {
  margin: 10px 0 0;
  color: var(--color-text);
  font-size: 27px;
}

.balance-icon {
  font-size: 30px;
}

/* Panel del formulario */
.transaction-form-panel,
.transactions-panel {
  padding: 24px;
  margin-bottom: 24px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background-color: var(--color-surface);
}

.transaction-form-panel h3,
.transactions-panel h3 {
  margin: 0 0 22px;
  color: var(--color-text);
  font-size: 17px;
}

/* Distribución de los campos del formulario */
.transaction-form-panel form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

/* Agrupación de etiqueta y campo */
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

/* Estilos compartidos de inputs y selectores */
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

/* Indicador visual al seleccionar un campo */
.form-group input:focus,
.form-group select:focus {
  outline: 2px solid #16a36a;
  outline-offset: 1px;
}

/* Botón para guardar */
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

/* Efecto al pasar el ratón por el botón */
.submit-button:hover {
  background-color: #128456;
}

/* Estado vacío del historial */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 35px 15px;
  text-align: center;
}

.empty-state span {
  font-size: 32px;
}

.empty-state p {
  margin-bottom: 6px;
  color: var(--color-text);
  font-size: 14px;
  font-weight: 600;
}

.empty-state small {
  color: var(--color-text-secondary);
  font-size: 12px;
}

/* Buscador y filtros del historial */
.history-filters {
  display: grid;
  grid-template-columns: minmax(0, 2fr) repeat(3, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 18px;
}

/* Resumen de los movimientos filtrados */
.filter-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  margin-bottom: 18px;
  border-radius: 8px;
  background-color: var(--color-hover);
}

.filter-summary p {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 13px;
}

.filter-summary strong {
  color: var(--color-text);
}

.filter-summary .edit-button {
  flex-shrink: 0;
}

.no-results {
  margin: 0;
  padding: 24px 0;
  color: var(--color-text-secondary);
  font-size: 14px;
  text-align: center;
}

/* Permite desplazamiento horizontal en tablas estrechas */
.table-container {
  overflow-x: auto;
}

/* Tabla del historial */
table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  white-space: nowrap;
}

th,
td {
  padding: 14px 12px;
  border-bottom: 1px solid var(--color-border);
  font-size: 13px;
}

th {
  color: var(--color-text-secondary);
  font-weight: 600;
}

td {
  color: var(--color-text);
}

/* Etiquetas de ingreso y gasto */
.type-badge {
  display: inline-block;
  padding: 5px 9px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
}

.type-badge.income {
  background-color: #dcfce7;
  color: #15803d;
}

.type-badge.expense {
  background-color: #fee2e2;
  color: #b91c1c;
}

/* Colores de las cantidades */
.amount-cell {
  font-weight: 600;
}

.amount-cell.income {
  color: #16a36a;
}

.amount-cell.expense {
  color: #dc5252;
}


/* Botón para editar una transacción. */
.edit-button {
  margin-left: auto;
  padding: 6px 12px;
  border: 1px solid var(--color-border);
  border-radius: 7px;
  background-color: var(--color-surface);
  color: var(--color-text-secondary);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s, color 0.2s, border-color 0.2s;
}

/* Resaltamos el botón al pasar el ratón. */
.edit-button:hover {
  background-color: var(--color-hover);
  color: var(--color-text);
  border-color: var(--color-text-secondary);
}

/* Botón para eliminar una transacción. */
.delete-button {
  padding: 6px 12px;
  border: 1px solid #dc2626;
  border-radius: 7px;
  background-color: var(--color-surface);
  color: #dc2626;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s, color 0.2s, border-color 0.2s;
}

/* Resaltamos el botón al pasar el ratón. */
.delete-button:hover {
  background-color: #dc2626;
  color: #ffffff;
}

/* Separamos los botones de acciones de cada transacción. */
td .edit-button,
td .delete-button {
  margin-right: 6px;
}

/* Separamos los botones del formulario. */
.submit-button+.edit-button {
  margin-left: 8px;
}

/* Botón para cancelar la edición */
.cancel-button {
  align-self: end;
  min-height: 42px;
  padding: 10px 18px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background-color: transparent;
  color: var(--color-text-secondary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

/* Efecto al pasar el ratón por cancelar */
.cancel-button:hover {
  background-color: var(--color-background-secondary);
}

/* Adaptación para móviles */
@media (max-width: 700px) {
  .transactions-page {
    padding: 20px;
  }

  .transaction-form-panel form {
    grid-template-columns: 1fr;
  }

  .page-intro {
    align-items: flex-start;
    flex-direction: column;
  }
}

/* Mensaje de error al cargar las categorías. */
.category-error {
  color: #dc5252;
  font-size: 12px;
}

/* En pantallas estrechas mostramos cada movimiento como una tarjeta. */
@media (max-width: 900px) {
  .history-filters {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .filter-search,
  .filter-month {
    grid-column: 1 / -1;
  }

  .table-container {
    overflow-x: visible;
  }

  table,
  tbody {
    display: block;
    white-space: normal;
  }

  thead {
    display: none;
  }

  tbody tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 6px 12px;
    padding: 16px 0;
    border-bottom: 1px solid var(--color-border);
  }

  tbody tr:first-child {
    padding-top: 0;
  }

  tbody tr:last-child {
    padding-bottom: 0;
    border-bottom: none;
  }

  td {
    padding: 0;
    border-bottom: none;
    overflow-wrap: anywhere;
  }

  .description-cell {
    font-size: 14px;
    font-weight: 600;
  }

  .category-cell,
  .date-cell {
    color: var(--color-text-secondary);
  }

  .date-cell {
    text-align: right;
  }

  /* El signo y el color del importe ya indican si es un ingreso o un gasto. */
  .type-cell {
    display: none;
  }

  .amount-cell {
    grid-row: 1;
    grid-column: 2;
    font-size: 14px;
    text-align: right;
    white-space: nowrap;
  }

  .actions-cell {
    display: flex;
    grid-column: 1 / -1;
    gap: 10px;
    margin-top: 6px;
  }

  .actions-cell .edit-button,
  .actions-cell .delete-button {
    flex: 1;
    margin: 0;
    font-size: 13px;
  }
}
</style>
