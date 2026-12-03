<script setup lang="ts">

// Definimos las propiedades que recibirá la tarjeta desde su componente padre.
interface Props {
    title: string
    amount: string
    description: string
    icon: string
    variant: 'primary' | 'success' | 'danger' | 'info'
}

// Registramos las propiedades y sus tipos para TypeScript.
defineProps<Props>()
</script>

<template>
  <!-- Tarjeta individual del resumen financiero -->
  <article class="summary-card">

    <!-- Cabecera con el título y el icono -->
    <div class="card-header">
      <span class="card-title">{{ title }}</span>

      <!-- El color del icono depende del tipo de indicador -->
      <div class="card-icon" :class="variant">
        {{ icon }}
      </div>
    </div>

    <!-- Cantidad principal -->
    <div class="card-amount">
      {{ amount }}
    </div>

    <!-- Texto descriptivo de la cantidad -->
    <p class="card-description">
      {{ description }}
    </p>

  </article>
</template>

<style scoped>
/* Diseño general de la tarjeta */
.summary-card {
  padding: 22px;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
  min-width: 0;
  transition: background-color 0.2s ease;
}

/* Distribución del título y el icono */
.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

/* Título de cada indicador */
.card-title {
  color: var(--color-text-secondary);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.5px;
}

/* Contenedor del icono */
.card-icon {
  width: 38px;
  height: 38px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  font-size: 18px;
}

/* Colores según el tipo de indicador */
.card-icon.primary {
  background-color: #dbeafe;
}

.card-icon.success {
  background-color: #dcfce7;
}

.card-icon.danger {
  background-color: #fee2e2;
}

.card-icon.info {
  background-color: #e0e7ff;
}

/* Cantidad principal */
.card-amount {
  margin-top: 20px;
  color: var(--color-text);
  font-size: 25px;
  font-weight: 700;
}

/* Descripción secundaria */
.card-description {
  margin: 8px 0 0;
  color: var(--color-text-secondary);
  font-size: 12px;
}
</style>