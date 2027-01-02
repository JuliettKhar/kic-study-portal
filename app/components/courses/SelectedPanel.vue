<template>
  <UiCard class="selected-panel" :aria-labelledby="titleId" :aria-busy="isLoading">
    <!-- Focusable from code only: takes the focus when the pressed button disappears. -->
    <h2 :id="titleId" ref="heading" class="selected-panel__title" tabindex="-1">
      {{ $t('courses.selected.title') }}
      <span v-if="!isLoading && status === 'ready'" class="selected-panel__count">
        {{ items.length }}
      </span>
    </h2>
    <p class="selected-panel__description">{{ $t('courses.selected.description') }}</p>

    <!-- Before the list, in the flow of the page: many warnings push the list down, never cover it. -->
    <CoursesOverlapWarnings :overlaps="isLoading ? [] : check.overlaps" />

    <div v-if="isLoading" class="selected-panel__list" role="status">
      <span class="selected-panel__sr-only">{{ $t('courses.selected.loading') }}</span>
      <div v-for="n in 2" :key="n" class="selected-panel__item">
        <div class="selected-panel__skeleton">
          <UiSkeleton width="40%" />
          <UiSkeleton width="70%" height="1rem" />
          <UiSkeleton width="55%" />
        </div>
      </div>
    </div>
    <div v-else-if="status === 'error'" class="selected-panel__error" role="alert">
      <p class="selected-panel__error-text">{{ $t('courses.selected.error') }}</p>
      <UiButton variant="outline" @click="retry">{{ $t('courses.catalog.retry') }}</UiButton>
    </div>
    <p v-else-if="items.length === 0" class="selected-panel__empty">
      {{ $t('courses.selected.empty') }}
    </p>
    <ul v-else ref="list" class="selected-panel__list">
      <li v-for="(item, index) in items" :key="item.number" class="selected-panel__item">
        <CoursesCourseSummary v-if="item.course" :course="item.course" :track="item.track" />
        <div v-else>
          <h3 class="selected-panel__number">{{ item.name }}</h3>
          <!-- Without the catalog it is not known whether the course is still in it. -->
          <p v-if="catalogStatus === 'ready'" class="selected-panel__missing">
            {{ $t('courses.selected.missing') }}
          </p>
        </div>

        <UiButton
          v-if="!item.course"
          data-remove
          variant="outline"
          :aria-label="$t('courses.removeCourse', { name: item.name })"
          @click="(event: MouseEvent) => remove(event, item.number, index)"
        >
          {{ $t('courses.remove') }}
        </UiButton>
        <button
          v-else
          type="button"
          data-remove
          class="selected-panel__remove"
          :aria-label="$t('courses.removeCourse', { name: item.name })"
          @click="(event) => remove(event, item.number, index)"
        >
          <Icon name="lucide:trash-2" aria-hidden="true" />
        </button>

        <div v-if="item.needsTrack || item.track" class="selected-panel__track">
          <CoursesTrackSwitch
            v-if="item.needsTrack"
            :model-value="item.track ?? undefined"
            :label="$t('courses.trackOf', { name: item.name })"
            @update:model-value="(track) => track && emit('setTrack', item.number, track)"
          />
          <UiBadge v-else shape="tag">{{ $t(`courses.track.${item.track}`) }}</UiBadge>
          <!-- The course got a second track after it was saved. -->
          <p v-if="item.needsTrack && !item.track" class="selected-panel__missing">
            {{ $t('courses.selected.chooseTrack') }}
          </p>
        </div>

        <p v-if="item.isUnchecked" class="selected-panel__unchecked">
          <Icon name="lucide:circle-help" aria-hidden="true" />
          {{ $t('courses.overlaps.unchecked') }}
        </p>
      </li>
    </ul>
  </UiCard>
</template>

<script setup lang="ts">
import type { OverlapCheck } from '#shared/utils/course-overlaps'
import type { Course } from '#shared/utils/courses'

const props = defineProps<{
  courses: Course[]
  selection: readonly CourseSelection[]
  check: OverlapCheck
  status: 'loading' | 'error' | 'ready'
  catalogStatus: 'loading' | 'error' | 'ready'
}>()

const emit = defineEmits<{
  remove: [syllabusNumber: string]
  setTrack: [syllabusNumber: string, track: CourseTrack]
  retry: []
}>()

const { t } = useI18n()

const titleId = useId()
const heading = useTemplateRef<HTMLHeadingElement>('heading')
const list = useTemplateRef<HTMLUListElement>('list')

// The names come from the catalog, so the list waits for both. A failed catalog does not hide it.
const isLoading = computed(() => props.status === 'loading' || props.catalogStatus === 'loading')

const items = computed(() =>
  props.selection.map(({ syllabusNumber, track }) => {
    const course = props.courses.find((item) => item.syllabusNumber === syllabusNumber)
    const onlyTrack = course && getOnlyTrack(course)

    return {
      number: syllabusNumber,
      name: course?.name ?? t('courses.syllabusNumber', { number: syllabusNumber }),
      course,
      needsTrack: course !== undefined && onlyTrack === undefined,
      // The catalog can have changed since the course was saved.
      track: onlyTrack === undefined ? track : onlyTrack,
      isUnchecked: props.check.unchecked.includes(syllabusNumber),
    }
  }),
)

const REPEATED_KEY_MS = 500
let lastKeyPress = -Infinity

/** A second Enter in quick succession, or one held down: meant for the button that is gone. */
function isRepeatedKey(event: MouseEvent): boolean {
  // Clicks made with the keyboard have no click count.
  if (event.detail !== 0) return false

  const isRepeated = event.timeStamp - lastKeyPress < REPEATED_KEY_MS
  lastKeyPress = event.timeStamp
  return isRepeated
}

/** The pressed button disappears, so the focus moves to the next course, or to the heading. */
async function remove(event: MouseEvent, syllabusNumber: string, index: number) {
  // The next course moves under the pointer, so a double click would remove it as well.
  if (event.detail > 1 || isRepeatedKey(event)) return

  emit('remove', syllabusNumber)
  await nextTick()

  // Read from the page: Vue does not promise the order of refs inside `v-for`.
  const buttons = list.value?.querySelectorAll<HTMLButtonElement>('[data-remove]') ?? []
  const next = buttons[Math.min(index, buttons.length - 1)] ?? heading.value
  next?.focus()
}

function retry() {
  emit('retry')
  heading.value?.focus()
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
  &__empty,
  &__error-text,
  &__missing {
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

  &__error {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-md);
    margin-top: var(--space-md);
  }

  &__error-text {
    margin: 0;
    color: var(--color-error-text);
  }

  &__number {
    margin: 0;
    font-family: var(--font-ui);
    font-size: var(--font-size-body-md);
    font-weight: 600;
    line-height: 1.5rem;
  }

  &__missing {
    margin-top: var(--space-xs);
  }

  &__skeleton {
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
  }

  &__sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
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

  &__track,
  &__unchecked {
    grid-column: 1 / -1;
  }

  &__unchecked {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
    margin: 0;
    color: var(--color-on-surface-variant);
    font-size: var(--font-size-body-xs);
    line-height: 1.125rem;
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
