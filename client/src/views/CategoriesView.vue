<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

// Importamos los servicios para consultar y crear categorías.
import {
  getCategories,
  createCategory,
  updateCategory,
  type Category,
  deleteCategory,
} from '@/services/categoryService'

// Importamos los componentes reutilizables de confirmación y notificaciones.
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import ToastMessage from '@/components/common/ToastMessage.vue'

// Importamos el estado de autenticación del usuario.
import { useAuth } from '@/composables/useAuth'

// Comprobamos si el usuario ha iniciado sesión como admin.
const { isAdmin } = useAuth()

// Almacenamos todas las categorías recibidas desde la API.
const categories = ref<Category[]>([])

// Controlamos los estados de carga y los posibles errores.
const loading = ref(false)
const error = ref('')

// Controlamos la visibilidad y el estado del formulario.
const showForm = ref(false)

// Controlamos la visibilidad de la ventana de confirmación.
const showDeleteDialog = ref(false)

// Guardamos la categoría que queremos eliminar.
const categoryToDelete = ref<Category | null>(null)

// Guardamos el identificador de la categoría que estamos editando. Si es null, el formulario
// se utiliza para crear una categoría nueva.
const editingCategoryId = ref<number | null>(null)

const saving = ref(false)

// Controlamos las notificaciones emergentes de éxito y error.
const showToast = ref(false)
const toastMessage = ref('')
const toastType = ref<'success' | 'error'>('success')

// Mostramos una notificación con el mismo componente que usamos en Presupuestos.
function showNotification(message: string, type: 'success' | 'error') {
  toastMessage.value = message
  toastType.value = type
  showToast.value = false

  // Reiniciamos la visibilidad para que también se muestre si el mensaje se repite.
  setTimeout(() => {
    showToast.value = true
  }, 50)
}

// Datos del formulario de creación.
const form = ref({
  name: '',
  type: 'expense' as 'income' | 'expense',
  color: '#64748b',
  parent_id: null as number | null,
})

// Obtenemos las categorías principales del mismo tipo seleccionado.
const availableParents = computed(() =>
  categories.value.filter(
    (category) =>
      category.type === form.value.type &&
      category.parent_id === null,
  ),
)

// Filtramos las categorías principales de gastos.
const expenseCategories = computed(() =>
  categories.value.filter(
    (category) =>
      category.type === 'expense' && category.parent_id === null,
  ),
)

// Filtramos las categorías principales de ingresos.
const incomeCategories = computed(() =>
  categories.value.filter(
    (category) =>
      category.type === 'income' && category.parent_id === null,
  ),
)

// Si cambiamos entre ingreso y gasto, quitamos el padre seleccionado.
watch(
  () => form.value.type,
  () => {
    // Al editar, la categoría principal cargada ya es del mismo tipo y debemos conservarla.
    const isValidParent = availableParents.value.some(
      (parent) => Number(parent.id) === Number(form.value.parent_id),
    )

    if (!isValidParent) form.value.parent_id = null
  },
)

// Obtenemos las subcategorías de una categoría principal.
function getChildren(parentId: number): Category[] {
  return categories.value.filter(
    (category) => Number(category.parent_id) === parentId,
  )
}

// Consultamos las categorías almacenadas en PostgreSQL.
async function loadCategories() {
  loading.value = true
  error.value = ''

  try {
    categories.value = await getCategories()
  } catch (err) {
    console.error('Error al cargar las categorías:', err)
    error.value = 'No se pudieron cargar las categorías.'
  } finally {
    loading.value = false
  }
}

// Cargamos los datos de una categoría en el formulario para editarla.
function startEdit(category: Category) {
  if (!isAdmin.value) return

  editingCategoryId.value = category.id

  // Copiamos los datos de la categoría seleccionada al formulario.
  form.value = {
    name: category.name,
    type: category.type,
    color: category.color,
    parent_id: category.parent_id,
  }

  // Mostramos el formulario de edición.
  showForm.value = true
}

// Guardamos una categoría nueva o actualizamos la que estamos editando.
async function submitCategory() {
  if (!isAdmin.value) return

  // Evitamos enviar nombres vacíos.
  if (!form.value.name.trim()) {
    showNotification('Introduce un nombre para la categoría.', 'error')
    return
  }

  saving.value = true

  try {
    // Preparamos los datos comunes para crear o actualizar.
    const categoryData = {
      name: form.value.name.trim(),
      type: form.value.type,
      color: form.value.color,
      icon: null,
      parent_id: form.value.parent_id,
    }

    if (editingCategoryId.value !== null) {
      // Si hay un identificador, actualizamos la categoría existente.
      await updateCategory(editingCategoryId.value, categoryData)
      showNotification('Categoría actualizada correctamente.', 'success')
    } else {
      // Si no hay identificador, creamos una categoría nueva.
      await createCategory(categoryData)
      showNotification('Categoría creada correctamente.', 'success')
    }

    // Volvemos a consultar las categorías para actualizar la pantalla.
    await loadCategories()

    // Limpiamos el formulario y salimos del modo edición.
    form.value = {
      name: '',
      type: 'expense',
      color: '#64748b',
      parent_id: null,
    }
    editingCategoryId.value = null
  } catch (err) {
    console.error('Error al guardar la categoría:', err)
    showNotification(
      err instanceof Error ? err.message : 'No se pudo guardar la categoría.',
      'error',
    )
  } finally {
    saving.value = false
  }
}

// Abrimos la ventana de confirmación para eliminar una categoría.
function removeCategory(category: Category) {
  if (!isAdmin.value) return

  categoryToDelete.value = category
  showDeleteDialog.value = true
}

// Eliminamos la categoría después de confirmar la acción.
async function confirmDeleteCategory() {
  if (!isAdmin.value) return

  // Comprobamos que exista una categoría seleccionada.
  if (!categoryToDelete.value) return

  try {
    // Eliminamos la categoría en Postgre.
    await deleteCategory(categoryToDelete.value.id)

    // Actualizamos la lista para reflejar el cambio.
    await loadCategories()

    showNotification('Categoría eliminada correctamente.', 'success')
  } catch (error) {
    // Mostramos el mensaje devuelto por la API.
    showNotification(
      error instanceof Error ? error.message : 'No se pudo eliminar la categoría.',
      'error',
    )
  } finally {
    // Limpiamos la categoría seleccionada.
    categoryToDelete.value = null
  }
}

// Cargamos las categorías al entrar en la página.
onMounted(loadCategories)
</script>

<template>
  <main class="categories-page">
    <!-- Cabecera de la página. -->
    <div class="page-header">
      <div>
        <h1>Categorías</h1>
        <p>Organiza tus ingresos y gastos.</p>
      </div>
      <!-- Botón para mostrar el formulario de creación -->
      <button v-if="isAdmin" class="new-category-button" @click="showForm = !showForm">
        + Nueva Categoría
      </button>
    </div>

    <!-- Formulario para crear una categoría o subcategoría. -->
    <section v-if="isAdmin && showForm" class="category-form-panel">
      <h2>{{ editingCategoryId !== null ? 'Editar categoría' : 'Nueva categoría' }}</h2>

      <form @submit.prevent="submitCategory">
        <!-- Nombre de la categoría. -->
        <div class="form-group">
          <label for="category-name">Nombre</label>
          <input id="category-name" v-model="form.name" type="text" maxlength="100" placeholder="Ej. Alimentación"
            required />
        </div>

        <!-- Tipo de movimiento. -->
        <div class="form-group">
          <label for="category-type">Tipo</label>
          <select id="category-type" v-model="form.type">
            <option value="expense">Gasto</option>
            <option value="income">Ingreso</option>
          </select>
        </div>

        <!-- Categoría principal opcional. -->
        <div class="form-group">
          <label for="category-parent">Categoría principal</label>
          <select id="category-parent" v-model.number="form.parent_id">
            <option :value="null">Ninguna (categoría principal)</option>
            <option v-for="parent in availableParents" :key="parent.id" :value="parent.id">
              {{ parent.name }}
            </option>
          </select>
        </div>

        <!-- Color de la categoría. -->
        <div class="form-group">
          <label for="category-color">Color</label>
          <input id="category-color" v-model="form.color" type="color" />
        </div>

        <!-- Acciones del formulario. -->
        <div class="form-actions">
          <button type="button" class="cancel-button" @click="showForm = false; editingCategoryId = null">
            Cancelar
          </button>

          <button type="submit" class="submit-button" :disabled="saving">
            {{
              saving
                ? 'Guardando...'
                : editingCategoryId !== null
                  ? 'Guardar cambios'
                  : 'Guardar categoría'
            }}
          </button>
        </div>
      </form>
    </section>

    <!-- Mensaje mientras se cargan las categorías. -->
    <div v-if="loading" class="status-message">
      Cargando categorías...
    </div>

    <!-- Mensaje si se produce algún error. -->
    <div v-else-if="error" class="status-message error-message">
      {{ error }}
      <button class="retry-button" @click="loadCategories">
        Reintentar
      </button>
    </div>

    <!-- Contenido principal cuando termina la carga. -->
    <template v-else>
      <div class="categories-grid">
        <!-- Panel de gastos. -->
        <section class="categories-content">
          <div class="section-header">
            <div>
              <h2>Gastos</h2>
              <p>Categorías para organizar tus gastos.</p>
            </div>
            <span class="category-count">
              {{ expenseCategories.length }}
            </span>
          </div>

          <div v-if="expenseCategories.length === 0" class="empty-message">
            Todavía no tienes categorías de gastos.
          </div>

          <div v-else class="category-list">
            <!-- Recorremos las categorías principales de gastos. -->
            <div v-for="category in expenseCategories" :key="category.id" class="category-item">
              <div class="category-main">
                <span class="category-color" :style="{ backgroundColor: category.color }"></span>

                <span class="category-name">
                  {{ category.name }}
                </span>

                <!-- Botón para editar esta categoría. -->
                <button v-if="isAdmin" type="button" class="edit-category-button" @click="startEdit(category)">
                  Editar
                </button>
                <!-- Eliminamos la categoría seleccionada. -->
                <button v-if="isAdmin" class="delete-category-button" type="button" @click="removeCategory(category)">
                  Eliminar
                </button>
              </div>

              <!-- Mostramos las subcategorías de la categoría principal. -->
              <div v-if="getChildren(category.id).length > 0" class="subcategory-list">
                <div v-for="child in getChildren(category.id)" :key="child.id" class="subcategory-item">
                  <span class="subcategory-color" :style="{ backgroundColor: child.color }"></span>
                  <span>{{ child.name }}</span>
                  <!-- Botón para editar esta subcategoría. -->
                  <button v-if="isAdmin" type="button" class="edit-category-button" @click="startEdit(child)">
                    Editar
                  </button>
                  <!-- Eliminamos la categoría seleccionada. -->
                  <button v-if="isAdmin" class="delete-category-button" type="button" @click="removeCategory(child)">
                    Eliminar
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- Panel de ingresos. -->
        <section class="categories-content">
          <div class="section-header">
            <div>
              <h2>Ingresos</h2>
              <p>Categorías para organizar tus ingresos.</p>
            </div>
            <span class="category-count">
              {{ incomeCategories.length }}
            </span>
          </div>

          <div v-if="incomeCategories.length === 0" class="empty-message">
            Todavía no tienes categorías de ingresos.
          </div>

          <div v-else class="category-list">
            <!-- Recorremos las categorías principales de ingresos. -->
            <div v-for="category in incomeCategories" :key="category.id" class="category-item">
              <div class="category-main">
                <span class="category-color" :style="{ backgroundColor: category.color }"></span>

                <span class="category-name">
                  {{ category.name }}
                </span>
                <!-- Botón para editar esta categoría. -->
                <button v-if="isAdmin" type="button" class="edit-category-button" @click="startEdit(category)">
                  Editar
                </button>
                <!-- Eliminamos la categoría seleccionada. -->
                <button v-if="isAdmin" class="delete-category-button" type="button" @click="removeCategory(category)">
                  Eliminar
                </button>
              </div>

              <!-- Mostramos las posibles subcategorías. -->
              <div v-if="getChildren(category.id).length > 0" class="subcategory-list">
                <div v-for="child in getChildren(category.id)" :key="child.id" class="subcategory-item">
                  <span class="subcategory-color" :style="{ backgroundColor: child.color }"></span>
                  <span>{{ child.name }}</span>
                  <!-- Botón para editar esta subcategoría. -->
                  <button v-if="isAdmin" type="button" class="edit-category-button" @click="startEdit(child)">
                    Editar
                  </button>
                  <!-- Eliminamos la categoría seleccionada. -->
                  <button v-if="isAdmin" class="delete-category-button" type="button" @click="removeCategory(child)">
                    Eliminar
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </template>
  </main>

  <!-- Ventana personalizada para confirmar la eliminación. -->
  <ConfirmDialog v-if="isAdmin" v-model="showDeleteDialog" title="Eliminar categoría"
    :message="`¿Estás seguro de que quieres eliminar la categoría '${categoryToDelete?.name ?? ''}'? Esta acción no se puede deshacer.`"
    confirm-text="Eliminar" cancel-text="Cancelar" @confirm="confirmDeleteCategory" />

  <!-- Notificaciones emergentes para las operaciones de categorías. -->
  <ToastMessage v-model="showToast" :message="toastMessage" :type="toastType" />
</template>

<style scoped>
/* Distribución general de la página. */
.categories-page {
  padding: 32px;
}

/* Cabecera de la sección. */
.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 24px;
}

.page-header h1 {
  margin: 0 0 8px;
  color: var(--color-text);
  font-size: 22px;
  font-weight: 600;
}

.page-header p {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 14px;
}

/* Distribución de los paneles de ingresos y gastos. */
.categories-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

/* Panel principal de categorías. */
.categories-content {
  min-width: 0;
  padding: 24px;
  border-radius: 12px;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
}

/* Cabecera de cada sección. */
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 20px;
}

.section-header h2 {
  margin: 0 0 8px;
  color: var(--color-text);
  font-size: 17px;
  font-weight: 600;
}

.section-header p {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 13px;
}

/* Número de categorías de cada sección. */
.category-count {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 30px;
  height: 30px;
  padding: 0 8px;
  border-radius: 8px;
  background-color: var(--color-hover);
  color: var(--color-text-secondary);
  font-size: 13px;
}

/* Lista de categorías principales. */
.category-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.category-item {
  padding-bottom: 14px;
  border-bottom: 1px solid var(--color-border);
}

.category-item:last-child {
  padding-bottom: 0;
  border-bottom: none;
}

/* Nombre y color de cada categoría. */
.category-main {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--color-text);
  font-size: 14px;
  font-weight: 600;
}

.category-color {
  width: 12px;
  height: 12px;
  border-radius: 4px;
  flex-shrink: 0;
}

.category-name {
  flex: 1;
  min-width: 0;
  font-size: 14px;
}

/* Lista de subcategorías. */
.subcategory-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 13px;
  margin-left: 22px;
  padding-left: 15px;
  border-left: 1px solid var(--color-border);
}

.subcategory-item {
  display: flex;
  align-items: center;
  gap: 9px;
  color: var(--color-text-secondary);
  font-size: 13px;
}

.subcategory-color {
  width: 8px;
  height: 8px;
  border-radius: 3px;
  flex-shrink: 0;
}

/* Mensajes de carga y listas vacías. */
.status-message,
.empty-message {
  padding: 20px;
  color: var(--color-text-secondary);
  font-size: 13px;
}

.error-message {
  color: #dc5252;
}

.retry-button {
  display: block;
  margin-top: 12px;
  padding: 8px 14px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background-color: var(--color-surface);
  color: var(--color-text);
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
}

.retry-button:hover {
  background-color: var(--color-hover);
}

/* Botón para mostrar el formulario de creación. */
.new-category-button {
  padding: 10px 18px;
  border: none;
  border-radius: 8px;
  background-color: #16a36a;
  color: white;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.new-category-button:hover {
  background-color: #138858;
}

/* Panel que contiene el formulario. */
.category-form-panel {
  margin-bottom: 24px;
  padding: 24px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background-color: var(--color-surface);
}

.category-form-panel h2 {
  margin: 0 0 20px;
  color: var(--color-text);
  font-size: 17px;
  font-weight: 600;
}

/* Distribución de los campos del formulario. */
.category-form-panel form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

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

.form-group input[type="color"] {
  padding: 5px;
  cursor: pointer;
}

/* Botones de acción del formulario. */
.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  grid-column: 1 / -1;
}

.cancel-button,
.submit-button {
  padding: 10px 16px;
  border-radius: 8px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.cancel-button {
  border: 1px solid var(--color-border);
  background-color: var(--color-surface);
  color: var(--color-text);
}

.cancel-button:hover {
  background-color: var(--color-hover);
}

.submit-button {
  border: none;
  background-color: #16a36a;
  color: white;
}

.submit-button:hover {
  background-color: #138858;
}

.submit-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* Adaptación del formulario para móviles. */
@media (max-width: 800px) {
  .category-form-panel form {
    grid-template-columns: 1fr;
  }
}

/* Adaptación para móviles. */
@media (max-width: 800px) {
  .categories-page {
    padding: 20px;
  }

  .categories-grid {
    grid-template-columns: 1fr;
  }
}

/* Botón para editar una categoría o subcategoría. */
.edit-category-button {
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

/* Resaltamos ligeramente el botón al pasar el ratón. */
.edit-category-button:hover {
  background-color: var(--color-hover);
  color: var(--color-text);
  border-color: var(--color-text-secondary);
}

/* Colocamos los botones de editar y eliminar juntos. */
.category-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Diferenciamos visualmente la acción de eliminar. */
.delete-category-button {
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
.delete-category-button:hover {
  background-color: #dc2626;
  color: #ffffff;
}

/* En móviles estrechos colocamos los botones debajo del nombre para que no lo tapen. */
@media (max-width: 380px) {
  .category-main,
  .subcategory-item {
    flex-wrap: wrap;
  }

  .category-name,
  .subcategory-item > span:last-of-type {
    flex: 1 1 calc(100% - 30px);
    min-width: 0;
    overflow-wrap: anywhere;
  }
}
</style>
