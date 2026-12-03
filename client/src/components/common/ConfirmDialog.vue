<script setup lang="ts">
// Definimos las propiedades que recibirá el componente.
defineProps<{
    modelValue: boolean
    title: string
    message: string
    confirmText?: string
    cancelText?: string
}>()

// Definimos los eventos que podrá emitir el componente.
const emit = defineEmits<{
    'update:modelValue': [value: boolean]
    confirm: []
}>()

// Cerramos la ventana de confirmación.
function closeDialog() {
    emit('update:modelValue', false)
}

// Confirmamos la acción y cerramos la ventana.
function confirmAction() {
    emit('confirm')
    closeDialog()
}
</script>

<template>
  <!-- Fondo oscuro que cubre la aplicación. -->
  <div
    v-if="modelValue"
    class="dialog-overlay"
    @click.self="closeDialog"
  >
    <!-- Ventana de confirmación. -->
    <section
      class="confirm-dialog"
      role="dialog"
      aria-modal="true"
      :aria-label="title"
    >
      <!-- Icono de advertencia. -->
      <div class="dialog-icon">
        <span>!</span>
      </div>

      <!-- Título y descripción. -->
      <h3>{{ title }}</h3>
      <p>{{ message }}</p>

      <!-- Botones de la ventana. -->
      <div class="dialog-actions">
        <button
          type="button"
          class="dialog-button cancel-button"
          @click="closeDialog"
        >
          {{ cancelText || 'Cancelar' }}
        </button>

        <button
          type="button"
          class="dialog-button confirm-button"
          @click="confirmAction"
        >
          {{ confirmText || 'Confirmar' }}
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>

/* Fondo semitransparente de la ventana. */
.dialog-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(3px);
}

.confirm-dialog {
  width: 100%;
  max-width: 420px;
  padding: 28px;
  border: 1px solid var(--color-border);
  border-radius: 16px;
  background: var(--color-background);
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2);
  text-align: center;
}

/* Icono de advertencia. */
.dialog-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  margin: 0 auto 18px;
  border-radius: 50%;
  background: rgba(220, 38, 38, 0.12);
  color: #dc2626;
  font-size: 26px;
  font-weight: 700;
}

/* Título del diálogo. */
.confirm-dialog h3 {
  margin: 0 0 10px;
  color: var(--color-text);
  font-size: 19px;
}

/* Descripción del diálogo. */
.confirm-dialog p {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 14px;
  line-height: 1.6;
}

/* Distribución de los botones. */
.dialog-actions {
  display: flex;
  justify-content: center;
  gap: 12px;
  margin-top: 26px;
}

/* Estilo común de los botones. */
.dialog-button {
  min-width: 120px;
  padding: 11px 18px;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.2s ease;
}

/* Botón de cancelar. */
.cancel-button {
  background: var(--color-border);
  color: var(--color-text);
}

/* Botón de confirmación destructiva. */
.confirm-button {
  background: #dc2626;
  color: white;
}

/* Efecto al pasar el ratón. */
.dialog-button:hover {
  opacity: 0.85;
}

</style>