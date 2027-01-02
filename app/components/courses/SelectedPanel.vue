<template>
  <UiCard class="selected-panel" :aria-labelledby="titleId">
    <!-- Focusable from code only: takes the focus when the last course is removed. -->
    <h2 :id="titleId" ref="heading" class="selected-panel__title" tabindex="-1">
      {{ $t('courses.selected.title') }}
      <span class="selected-panel__count">{{ items.length }}</span>
    </h2>
    <p class="selected-panel__description">{{ $t('courses.selected.description') }}</p>

    <p v-if="items.length === 0" class="selected-panel__empty">
      {{ $t('courses.selected.empty') }}
    </p>
    <ul v-else ref="list" class="selected-panel__list">
      <li v-for="(item, index) in items" :key="item.number" class="selected-panel__item">
        <CoursesCourseSummary :course="item.course" :track="item.track" />

        <button
          type="button"
          class="selected-panel__remove"
          :aria-label="$t('courses.removeCourse', { name: item.course.name })"
          @click="(event) => remove(event, item.number, index)"
        >
          <Icon name="lucide:trash-2" aria-hidden="true" />
        </button>

        <div v-if="item.track" class="selected-panel__track">
          <CoursesTrackSwitch
            v-if="getOnlyTrack(item.course) === undefined"
            :model-value="item.track"
            :label="$t('courses.trackOf', { name: item.course.name })"
            @update:model-value="(track) => track && emit('setTrack', item.number, track)"
          />
          <UiBadge v-else shape="tag">{{ $t(`courses.track.${item.track}`) }}</UiBadge>
        </div>
      </li>
    </ul>
  </UiCard>
</template>

<script setup lang="ts">
import type { Course } from '#shared/utils/courses'

const props = defineProps<{
  courses: Course[]
  selection: readonly CourseSelection[]
}>()

const emit = defineEmits<{
  remove: [syllabusNumber: string]
  setTrack: [syllabusNumber: string, track: CourseTrack]
}>()

const titleId = useId()
const heading = useTemplateRef<HTMLHeadingElement>('heading')
const list = useTemplateRef<HTMLUListElement>('list')

const items = computed(() =>
  props.selection.flatMap(({ syllabusNumber, track }) => {
    const course = props.courses.find((item) => item.syllabusNumber === syllabusNumber)
    return course ? [{ number: syllabusNumber, track, course }] : []
  }),
)

/** The pressed button disappears, so the focus moves to the next course, or to the heading. */
async function remove(event: MouseEvent, syllabusNumber: string, index: number) {
  // The next course moves under the pointer, so a double click would remove it as well.
  if (event.detail > 1) return

  emit('remove', syllabusNumber)
  await nextTick()

  // Read from the page: Vue does not promise the order of refs inside `v-for`.
  const buttons = list.value?.querySelectorAll<HTMLButtonElement>('.selected-panel__remove') ?? []
  const next = buttons[Math.min(index, buttons.length - 1)] ?? heading.value
  next?.focus()
}
</script>

<style scoped lang="scss">
@use '~/assets/styles/tokens/breakpoints' as bp;

.selected-panel {
  &__title {
    display: flex;
    align-items: center;
    gap: var(--space-sm);
    margin: 0;
    font-family: var(--font-ui);
    font-size: var(--font-size-headline-sm);
    font-weight: 700;
    line-height: 1.75rem;

    &:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
    }
  }

  &__count {
    min-width: 1.5rem;
    padding: 0 var(--space-sm);
    border-radius: var(--radius-full);
    background: color-mix(in srgb, var(--color-primary-container) 12%, transparent);
    color: var(--color-primary);
    font-size: var(--font-size-body-sm);
    line-height: 1.5rem;
    text-align: center;
  }

  &__description,
  &__empty {
    margin: var(--space-sm) 0 0;
    color: var(--color-on-surface-variant);
    font-size: var(--font-size-body-sm);
    line-height: 1.25rem;
  }

  &__empty {
    margin-top: var(--space-md);
    padding: var(--space-lg) var(--space-md);
    border: 1px dashed var(--color-outline-variant);
    border-radius: var(--radius-lg);
    text-align: center;
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    margin: var(--space-md) 0 0;
    padding: 0;
    list-style: none;
  }

  &__item {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: var(--space-sm);
    align-items: start;
    padding: var(--space-md);
    border: 1px solid var(--color-outline-subtle);
    border-radius: var(--radius-lg);
    background: var(--color-surface-lowest);
  }

  &__track {
    grid-column: 1 / -1;
  }

  &__remove {
    display: flex;
    padding: var(--space-sm);
    border: none;
    border-radius: var(--radius-md);
    background: none;
    color: var(--color-on-surface-muted);
    font-size: 1.25rem;
    cursor: pointer;

    &:hover {
      background: color-mix(in srgb, var(--color-error) 8%, transparent);
      color: var(--color-error-text);
    }

    &:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
    }
  }

  // Tablet mockup: one row per course, with the track and the button on the right.
  @media (min-width: bp.$mobile) and (max-width: bp.$tablet - 0.02px) {
    &__item {
      grid-template-columns: minmax(0, 1fr) auto auto;
      align-items: center;
    }

    &__track {
      grid-column: 2;
      grid-row: 1;
    }

    &__remove {
      grid-column: 3;
    }
  }
}
</style>
