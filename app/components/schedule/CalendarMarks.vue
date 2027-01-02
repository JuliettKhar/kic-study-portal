<template>
  <span class="calendar-marks" :class="{ 'calendar-marks--inverted': inverted }">
    <span
      v-for="mark in marks"
      :key="mark"
      class="calendar-marks__dot"
      :class="`calendar-marks__dot--${mark}`"
    />
  </span>
</template>

<script setup lang="ts">
defineProps<{
  marks: CalendarMark[]
  /** On the blue background of the selected day. */
  inverted?: boolean
}>()
</script>

<style scoped lang="scss">
.calendar-marks {
  display: flex;
  gap: 2px;

  &__dot {
    width: 0.375rem;
    height: 0.375rem;
    border-radius: var(--radius-full);
  }

  &__dot--class {
    background: var(--color-primary);
  }

  &__dot--deadline {
    background: var(--color-warning);
  }

  &__dot--exam {
    background: var(--color-error-text);
  }

  &--inverted &__dot--class {
    background: var(--color-on-primary);
  }

  &--inverted &__dot--deadline {
    background: var(--color-tertiary-fixed);
  }

  // A ring tells the exam from the similar light assignment dot on the blue background.
  &--inverted &__dot--exam {
    box-shadow: 0 0 0 1px var(--color-on-primary);
  }
}
</style>
