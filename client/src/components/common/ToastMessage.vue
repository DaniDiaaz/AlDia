<script setup lang="ts">
// Importamos las herramientas necesarias de Vue.
import { onBeforeUnmount, watch } from 'vue'

// Definimos las propiedades del mensaje.
const props = defineProps<{
    modelValue: boolean
    message: string
    type: 'success' | 'error'
}>()

// Definimos el evento para cerrar la notificación.
const emit = defineEmits<{
    'update:modelValue': [value: boolean]
}>()

// Guardamos el temporizador para poder cancelarlo.
let timeout: ReturnType<typeof setTimeout> | undefined

// Cerramos la notificación.
function closeToast() {
    emit('update:modelValue', false)
}

// Cuando aparece un mensaje, programamos su desaparición.
watch(
    () => props.modelValue,
    (visible) => {
        // Cancelamos cualquier temporizador anterior.
        if (timeout) clearTimeout(timeout)

        // Si está visible, esperamos cuatro segundos.
        if (visible) {
            timeout = setTimeout(() => {
                closeToast()
            }, 4000)
            
        }
    },
)

// Limpiamos el temporizador al destruir el componente.
onBeforeUnmount(() => {
    if (timeout) clearTimeout(timeout)
})
</script>

<template>
  <!-- Mostramos la notificación cuando está activa. -->
  <Transition name="toast">
    <div
      v-if="modelValue && message"
      class="toast-message"
      :class="`toast-${type}`"
      :role="type === 'error' ? 'alert' : 'status'"
    >
      <!-- Icono según el tipo de notificación. -->
      <span class="toast-icon">
        {{ type === 'success' ? '✓' : '!' }}
      </span>

      <!-- Texto del mensaje. -->
      <span class="toast-text">{{ message }}</span>

      <!-- Botón para cerrar manualmente. -->
      <button
        type="button"
        class="toast-close"
        aria-label="Cerrar notificación"
        @click="closeToast"
      >
        ×
      </button>
    </div>
  </Transition>
</template>

<style scoped>

/* Posición de la notificación. */
.toast-message {
  position: fixed;
  top: 24px;
  right: 24px;
  z-index: 1100;
  display: flex;
  align-items: center;
  gap: 12px;
  width: min(420px, calc(100vw - 32px));
  padding: 16px;
  border: 1px solid var(--color-border);
  border-left: 4px solid;
  border-radius: 10px;
  background: var(--color-background);
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.15);
}

/* Notificación de éxito. */
.toast-success {
  border-left-color: #16a36a;
}

/* Notificación de error. */
.toast-error {
  border-left-color: #dc2626;
}

/* Icono de la notificación. */
.toast-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  font-weight: 700;
}

/* Color del icono de éxito. */
.toast-success .toast-icon {
  background: rgba(22, 163, 106, 0.12);
  color: #16a36a;
}

/* Color del icono de error. */
.toast-error .toast-icon {
  background: rgba(220, 38, 38, 0.12);
  color: #dc2626;
}

/* Texto del mensaje. */
.toast-text {
  flex: 1;
  color: var(--color-text);
  font-size: 14px;
  line-height: 1.5;
}

/* Botón de cierre. */
.toast-close {
  border: none;
  background: transparent;
  color: var(--color-text-secondary);
  font-size: 22px;
  cursor: pointer;
}

/* Animación de entrada y salida. */
.toast-enter-active,
.toast-leave-active {
  transition: all 0.25s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(20px);
}

/* Tamaño táctil del botón de cerrar. */
@media (max-width: 768px) {
  .toast-close {
    min-width: 44px;
  }
}
</style>
