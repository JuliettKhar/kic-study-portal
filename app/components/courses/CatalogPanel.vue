<template>
  <UiCard class="catalog-panel" :aria-labelledby="titleId" :aria-busy="status === 'loading'">
    <!-- Focusable from code only: takes the focus when the retry button disappears. -->
    <h2 :id="titleId" ref="heading" class="catalog-panel__title" tabindex="-1">
      {{ $t('courses.catalog.title') }}
    </h2>
    <p class="catalog-panel__description">{{ $t('courses.catalog.description') }}</p>

    <div v-if="status === 'loading'" class="catalog-panel__list" role="status">
      <span class="catalog-panel__sr-only">{{ $t('courses.catalog.loading') }}</span>
      <div v-for="n in 5" :key="n" class="catalog-panel__item">
        <div class="catalog-panel__skeleton">
          <UiSkeleton width="40%" />
          <UiSkeleton width="70%" height="1rem" />
          <UiSkeleton width="55%" />
        </div>
      </div>
    </div>

    <div v-else-if="status === 'error'" class="catalog-panel__message" role="alert">
      <p class="catalog-panel__error">{{ $t('courses.catalog.error') }}</p>
      <UiButton variant="outline" @click="retry">{{ $t('courses.catalog.retry') }}</UiButton>
    </div>

    <template v-else>
      <div class="catalog-panel__search">
        <Icon name="lucide:search" class="catalog-panel__search-icon" aria-hidden="true" />
        <input
          ref="search"
          v-model="filter.query"
          type="search"
          class="catalog-panel__search-input"
          :placeholder="$t('courses.catalog.searchPlaceholder')"
          :aria-label="$t('courses.catalog.search')"
        />
      </div>

      <div class="catalog-panel__filters">
        <div
          class="catalog-panel__tracks"
          role="group"
          :aria-label="$t('courses.catalog.trackFilter')"
        >
          <button
            v-for="track in TRACK_FILTERS"
            :key="track"
            type="button"
            class="catalog-panel__chip"
            :aria-pressed="filter.track === track"
            @click="filter.track = track"
          >
            {{ $t(`courses.catalog.tracks.${track}`) }}
          </button>
        </div>

        <select
          v-model="filter.term"
          class="catalog-panel__term"
          :aria-label="$t('courses.catalog.termFilter')"
        >
          <option value="all">{{ $t('courses.catalog.allTerms') }}</option>
          <option v-for="term in COURSE_TERMS" :key="term.value" :value="term.value">
            {{ $t(`courses.terms.${term.key}`) }}
          </option>
        </select>
      </div>

      <p class="catalog-panel__results" role="status">
        {{ $t('courses.catalog.results', visible.length) }}
      </p>

      <div v-if="visible.length === 0" class="catalog-panel__message">
        <p class="catalog-panel__empty">{{ $t('courses.catalog.empty') }}</p>
        <UiButton variant="outline" @click="clearFilter">
          {{ $t('courses.catalog.clearFilter') }}
        </UiButton>
      </div>
      <ul v-else class="catalog-panel__list">
        <li
          v-for="item in visible"
          :key="item.course.syllabusNumber ?? item.course.name"
          class="catalog-panel__item"
        >
          <CoursesCourseSummary class="catalog-panel__summary" :course="item.course" />

          <!-- A course without a syllabus number has no key to be selected by. -->
          <div v-if="item.number" class="catalog-panel__actions">
            <template v-if="!item.isAdded">
              <CoursesTrackSwitch
                v-if="item.onlyTrack === undefined"
                :model-value="choices.get(item.number)"
                :label="$t('courses.trackOf', { name: item.course.name })"
                @update:model-value="(track) => choose(item.number, track)"
              />
              <UiBadge v-else-if="item.onlyTrack" shape="tag">
                {{ $t(`courses.trackOnly.${item.onlyTrack}`) }}
              </UiBadge>
            </template>

            <!-- `aria-disabled` keeps the button in the tab order, so its reason can be heard. -->
            <UiButton
              :variant="item.isAdded ? 'outline' : 'primary'"
              :aria-label="
                $t(item.isAdded ? 'courses.addedCourse' : 'courses.addCourse', {
                  name: item.course.name,
                })
              "
              :aria-disabled="!canAdd || item.isAdded || item.track === undefined"
              :aria-describedby="item.needsChoice ? `${hintId}-${item.number}` : undefined"
              @click="add(item)"
            >
              <template #icon>
                <Icon :name="item.isAdded ? 'lucide:check' : 'lucide:plus'" aria-hidden="true" />
              </template>
              {{ $t(item.isAdded ? 'courses.added' : 'courses.add') }}
            </UiButton>
          </div>

          <p v-if="item.needsChoice" :id="`${hintId}-${item.number}`" class="catalog-panel__hint">
            {{ $t('courses.chooseTrack') }}
          </p>
        </li>
      </ul>
    </template>
  </UiCard>
</template>

<script setup lang="ts">
import type { Course } from '#shared/utils/courses'

const props = defineProps<{
  courses: Course[]
  selection: readonly CourseSelection[]
  status: 'loading' | 'error' | 'ready'
  /** False while the student's selection is not known. */
  canAdd: boolean
}>()

const emit = defineEmits<{
  add: [item: CourseSelection]
  retry: []
}>()

const TRACK_FILTERS = ['all', 'day', 'night'] as const

const titleId = useId()
const hintId = useId()
const heading = useTemplateRef<HTMLHeadingElement>('heading')
const search = useTemplateRef<HTMLInputElement>('search')

const filter = reactive<CourseFilter>({ query: '', track: 'all', term: 'all' })

/** Tracks chosen for courses that are not added yet, by syllabus number. */
const choices = reactive(new Map<string, CourseTrack>())

const visible = computed(() =>
  filterCourses(props.courses, filter).map((course) => {
    const number = course.syllabusNumber
    const onlyTrack = getOnlyTrack(course)
    const track = onlyTrack === undefined && number ? choices.get(number) : onlyTrack
    const isAdded = props.selection.some((item) => item.syllabusNumber === number)

    return {
      course,
      number,
      onlyTrack,
      track,
      isAdded,
      needsChoice: number !== null && !isAdded && track === undefined,
    }
  }),
)

function choose(number: string | null, track: CourseTrack | undefined) {
  if (number && track) choices.set(number, track)
}

function add({ number, track, isAdded }: (typeof visible.value)[number]) {
  if (!props.canAdd || !number || track === undefined || isAdded) return

  emit('add', { syllabusNumber: number, track })
  // A course that is removed later is chosen anew.
  choices.delete(number)
}

// Both buttons disappear when pressed, so the focus moves on.
function retry() {
  emit('retry')
  heading.value?.focus()
}

async function clearFilter() {
  Object.assign(filter, { query: '', track: 'all', term: 'all' })
  await nextTick()
  search.value?.focus()
}
</script>

<style scoped lang="scss">
@use '~/assets/styles/tokens/breakpoints' as bp;

.catalog-panel {
  &__title {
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

  &__description {
    margin: var(--space-sm) 0 0;
    color: var(--color-on-surface-variant);
    font-size: var(--font-size-body-sm);
    line-height: 1.25rem;
  }

  &__search {
    position: relative;
    margin-top: var(--space-md);
  }

  &__search-icon {
    position: absolute;
    top: 50%;
    left: 0.875rem;
    // Clicks pass through to the input underneath.
    pointer-events: none;
    color: var(--color-on-surface-muted);
    font-size: 1.25rem;
    transform: translateY(-50%);
  }

  // Same field as in the top bar (design.md: the bottom border turns primary on focus).
  &__search-input,
  &__term {
    border: 1px solid transparent;
    border-bottom: 2px solid var(--color-outline-subtle);
    border-radius: var(--radius-md);
    background: var(--color-surface-low);
    color: var(--color-on-surface);
    font-family: var(--font-ui);

    &:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
    }
  }

  &__search-input {
    width: 100%;
    appearance: none;
    padding: 0.625rem var(--space-md) 0.625rem 2.75rem;
    // 16px: iOS zooms into smaller fields.
    font-size: var(--font-size-body-md);

    &::placeholder {
      color: var(--color-on-surface-muted);
      font-size: var(--font-size-body-sm);
    }
  }

  &__filters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-sm);
    margin-top: var(--space-md);
  }

  &__tracks {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-sm);
  }

  &__chip {
    padding: var(--space-xs) var(--space-md);
    border: none;
    border-radius: var(--radius-full);
    background: var(--color-surface-container);
    color: var(--color-on-surface);
    font-family: var(--font-ui);
    font-size: var(--font-size-body-xs);
    font-weight: 500;
    line-height: 1rem;
    cursor: pointer;

    &[aria-pressed='true'] {
      background: var(--color-primary);
      color: var(--color-on-primary);
    }

    &:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
    }
  }

  &__term {
    padding: var(--space-xs) var(--space-sm);
    font-size: var(--font-size-body-sm);
  }

  &__results {
    margin: var(--space-md) 0 0;
    color: var(--color-on-surface-muted);
    font-family: var(--font-ui);
    font-size: var(--font-size-body-xs);
  }

  &__message {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-md);
    margin-top: var(--space-md);
    padding: var(--space-lg) var(--space-md);
    border: 1px dashed var(--color-outline-variant);
    border-radius: var(--radius-lg);
    text-align: center;
  }

  &__error,
  &__empty {
    margin: 0;
    color: var(--color-on-surface-variant);
    font-size: var(--font-size-body-sm);
  }

  &__error {
    color: var(--color-error-text);
  }

  &__list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    margin: var(--space-sm) 0 0;
    padding: 0;
    list-style: none;
  }

  &__item {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-sm) var(--space-md);
    padding: var(--space-md);
    border: 1px solid var(--color-outline-subtle);
    border-radius: var(--radius-lg);
    background: var(--color-surface-lowest);
  }

  // Below this width the actions move under the text instead of squeezing it.
  &__summary {
    flex: 1 1 15rem;
  }

  &__skeleton {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-sm);
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 0.75rem;
    margin-left: auto;
  }

  &__hint {
    flex-basis: 100%;
    margin: 0;
    color: var(--color-on-surface-muted);
    font-size: var(--font-size-body-xs);
    text-align: right;
  }

  &__sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  @media (max-width: bp.$tablet - 0.02px) {
    &__chip {
      padding: var(--space-sm) var(--space-md);
    }

    &__term {
      padding: var(--space-sm);
    }
  }

  // Mobile mockup: the actions are a row of their own under a divider.
  @media (max-width: bp.$mobile - 0.02px) {
    &__summary {
      flex-basis: 100%;
    }

    &__actions {
      flex: 1 1 100%;
      justify-content: space-between;
      padding-top: var(--space-sm);
      border-top: 1px solid var(--color-outline-subtle);

      // The button stays on the right without a track to show, or when enlarged text wraps it.
      > :last-child {
        margin-left: auto;
      }
    }
  }
}
</style>
