<template>
  <SchedulePanel
    ref="panel"
    tabindex="-1"
    :title="$t('schedule.deadlines.title')"
    :status="status"
    :empty="deadlines.length === 0"
    :empty-text="
      incomplete ? $t('schedule.deadlines.emptyIncomplete') : $t('schedule.deadlines.empty')
    "
    :error-text="errorText"
  >
    <!-- The mockups have another icon below the desktop width; CSS shows one of the two. -->
    <template #icon>
      <Icon
        name="lucide:clipboard-clock"
        class="schedule-deadlines__panel-icon"
        aria-hidden="true"
      />
      <span class="schedule-deadlines__panel-alert">
        <Icon name="lucide:triangle-alert" aria-hidden="true" />
      </span>
    </template>
    <!-- Without all the data the number would be wrong. -->
    <template v-if="status === 'ready' && deadlines.length > 0 && !incomplete" #actions>
      <span class="schedule-deadlines__count">
        {{ $t('schedule.deadlines.count', deadlines.length) }}
      </span>
    </template>

    <ul :id="listId" class="schedule-deadlines">
      <li
        v-for="item in visible"
        :key="item.id"
        class="schedule-deadlines__item"
        :class="{
          'schedule-deadlines__item--urgent': item.isOverdue || item.date === today,
        }"
      >
        <UiBadge
          class="schedule-deadlines__date"
          :variant="item.date === today ? 'warning' : 'neutral'"
          shape="tag"
          size="sm"
        >
          {{ item.date === today ? $t('schedule.deadlines.today') : formatDay(item.date) }}
        </UiBadge>
        <div class="schedule-deadlines__text">
          <h3 class="schedule-deadlines__title">
            <a
              v-if="item.url"
              class="schedule-deadlines__title-link"
              :href="item.url"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ item.title }}
              <Icon
                name="lucide:external-link"
                class="schedule-deadlines__icon"
                role="img"
                :aria-label="$t('schedule.deadlines.opensClassroom')"
              />
            </a>
            <template v-else>{{ item.title }}</template>
          </h3>
          <p class="schedule-deadlines__course">{{ item.course }}</p>
          <p class="schedule-deadlines__meta">
            <!-- The date stands once: on desktop in the badge on the left, so only the time is here. -->
            <span class="schedule-deadlines__due">
              <span class="schedule-deadlines__due-day">{{ formatWeekday(item.date) }}</span>
              <span
                v-if="item.date !== today || item.isOverdue"
                class="schedule-deadlines__due-date"
                >{{ formatDate(item.date) }}</span
              >
              {{ item.time }}
            </span>
            <!-- "Overdue" says more, and with both the due time does not fit on the line. -->
            <UiBadge
              v-if="item.date === today && !item.isOverdue"
              class="schedule-deadlines__today"
              variant="warning"
              shape="tag"
              size="sm"
            >
              {{ $t('schedule.deadlines.today') }}
            </UiBadge>
            <UiBadge variant="outline" shape="tag" size="sm">
              {{ $t('schedule.deadlines.notSubmitted') }}
            </UiBadge>
            <UiBadge
              v-if="item.isOverdue"
              class="schedule-deadlines__overdue"
              variant="danger"
              shape="tag"
              size="sm"
            >
              {{ $t('schedule.deadlines.overdue') }}
            </UiBadge>
          </p>
          <UiButton
            v-if="item.url && item.id === nearestId"
            class="schedule-deadlines__submit"
            variant="danger-outline"
            block
            :href="item.url"
            target="_blank"
            rel="noopener noreferrer"
            :aria-label="$t('schedule.deadlines.submitLabel', { title: item.title })"
          >
            {{ $t('schedule.deadlines.submit') }}
          </UiButton>
        </div>
      </li>
    </ul>
    <button
      v-if="initial.length < deadlines.length"
      type="button"
      class="schedule-deadlines__toggle"
      :aria-expanded="isExpanded"
      :aria-controls="listId"
      @click="isExpanded = !isExpanded"
    >
      {{
        isExpanded
          ? $t('schedule.deadlines.showLess')
          : $t('schedule.deadlines.showAll', { n: deadlines.length })
      }}
    </button>

    <template #errorAction>
      <!-- A plain link: sign-in is a server route that redirects to Google. -->
      <a
        v-if="errorCode === GoogleErrorCode.ScopeMissing"
        class="schedule-deadlines__link"
        href="/auth/google"
      >
        {{ $t('schedule.notice.grantAccess') }}
      </a>
      <UiButton v-else variant="outline" @click="retry">
        {{ $t('schedule.deadlines.retry') }}
      </UiButton>
    </template>

    <template #footer>
      <div class="schedule-deadlines__footer">
        <p v-if="incomplete" class="schedule-deadlines__incomplete" role="status">
          {{ $t('schedule.deadlines.incomplete') }}
        </p>
        <p class="schedule-deadlines__coverage">
          {{ $t('schedule.deadlines.coverage') }}
          <a
            class="schedule-deadlines__link"
            :href="moodleUrl"
            target="_blank"
            rel="noopener noreferrer"
            >{{ $t('schedule.deadlines.openMoodle') }}</a
          >
        </p>
      </div>
    </template>
  </SchedulePanel>
</template>

<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import type { Deadline } from '#shared/utils/deadlines'

const props = defineProps<{
  /** Ordered by the moment they are due. */
  deadlines: Deadline[]
  /** Current JST day, `YYYY-MM-DD`. */
  today: string
  status: ScheduleStatus
  /** A `GoogleErrorCode`, when `status` is `error`. */
  errorCode?: string
  /** Some assignments could not be loaded. */
  incomplete: boolean
}>()
const emit = defineEmits<{ retry: [] }>()

/** Deadlines ahead that are shown at once; overdue ones are always shown. */
const INITIAL_COUNT = 5

const { t, localeProperties } = useI18n()
const { moodleUrl } = useRuntimeConfig().public
const listId = useId()

const panel = useTemplateRef<ComponentPublicInstance>('panel')

/** Loading removes the button, so the focus moves to the panel instead of being lost. */
function retry() {
  panel.value?.$el.focus()
  emit('retry')
}

const isExpanded = ref(false)
const initial = computed(() => {
  const overdue = props.deadlines.filter(({ isOverdue }) => isOverdue).length
  return props.deadlines.slice(0, overdue + INITIAL_COUNT)
})
const nearestId = computed(() => findNextDeadline(props.deadlines)?.id)
const visible = computed(() => (isExpanded.value ? props.deadlines : initial.value))

const errorText = computed(() => {
  switch (props.errorCode) {
    case GoogleErrorCode.ScopeMissing:
      return t('schedule.deadlines.errors.scopeMissing')
    case GoogleErrorCode.RateLimited:
      return t('schedule.deadlines.errors.rateLimited')
    case GoogleErrorCode.Forbidden:
      return t('schedule.deadlines.errors.forbidden')
    default:
      return t('schedule.deadlines.errors.unavailable')
  }
})

const language = computed(() => localeProperties.value.language ?? 'ja-JP')
const formatDay = (date: string) =>
  formatJstDate(date, language.value, { month: 'short', day: 'numeric' })
const formatDate = (date: string) =>
  formatJstDate(date, language.value, { month: 'short', day: 'numeric', weekday: 'short' })
/** Says which day a time like `24:00` ends. */
const formatWeekday = (date: string) => formatJstDate(date, language.value, { weekday: 'short' })
</script>

<style scoped lang="scss">
@use '~/assets/styles/tokens/breakpoints' as bp;

.schedule-deadlines {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  margin: 0;
  padding: 0;
  list-style: none;
  font-family: var(--font-ui);
  font-size: var(--font-size-body-sm);
  line-height: 1.25rem;

  &__item {
    display: flex;
    align-items: flex-start;
    gap: var(--space-md);

    &:not(:last-child) {
      padding-bottom: var(--space-md);
      border-bottom: 1px solid var(--color-surface-highest);
    }
  }

  &__date {
    flex-shrink: 0;
    justify-content: center;
    // Fits the longest date, so the texts line up.
    min-width: 3.75rem;
    margin-top: var(--space-xs);
  }

  &__text {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  &__title {
    margin: 0;
    font-size: inherit;
    font-weight: 500;
  }

  &__course {
    margin: 0;
    color: var(--color-on-surface-variant);
  }

  &__meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-xs) var(--space-sm);
    margin: var(--space-xs) 0 0;
  }

  // Enlarged text wraps inside a badge instead of leaving the column.
  & &__meta > * {
    white-space: normal;
  }

  &__due {
    font-weight: 600;
  }

  // The badge's default red is too light for small text (#68).
  &__meta &__overdue {
    color: var(--color-error-text);
  }

  &__link,
  &__toggle {
    color: var(--color-primary);
    font-weight: 600;

    &:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
    }
  }

  &__title-link {
    color: inherit;
    text-decoration: none;

    &:hover {
      text-decoration: underline;
    }

    &:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
    }
  }

  &__panel-icon {
    flex-shrink: 0;
    color: var(--color-tertiary-container);
  }

  // Parts of the tablet and mobile mockups.
  &__panel-alert,
  &__count,
  &__due-date,
  &__meta &__today,
  &__text &__submit {
    display: none;
  }

  &__icon {
    color: var(--color-primary);
    font-size: var(--font-size-body-xs);
    vertical-align: -0.125em;
  }

  &__toggle {
    margin-top: var(--space-md);
    padding: var(--space-xs) 0;
    border: none;
    background: none;
    font-family: var(--font-ui);
    font-size: var(--font-size-body-sm);
    text-decoration: underline;
    cursor: pointer;
  }

  &__footer {
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
    color: var(--color-on-surface-variant);
    font-size: var(--font-size-body-xs);
    line-height: 1.25rem;
  }

  &__incomplete,
  &__coverage {
    margin: 0;
  }

  &__incomplete {
    color: var(--color-on-surface);
    font-weight: 600;
  }

  // Tablet and mobile (Figma 303:473, 303:871): cards instead of rows.
  @media (max-width: bp.$tablet - 0.02px) {
    gap: 0.75rem;

    &__panel-icon,
    &__due-day,
    &__item &__date {
      display: none;
    }

    &__due-date {
      display: inline;
    }

    &__panel-alert {
      display: inline-flex;
      flex-shrink: 0;
      align-items: center;
      justify-content: center;
      width: 1.75rem;
      height: 1.75rem;
      border-radius: var(--radius-lg);
      background: color-mix(in srgb, var(--color-error) 8%, transparent);
      color: var(--color-error-text);
      font-size: 1rem;
    }

    &__count {
      display: inline;
      flex-shrink: 0;
      color: var(--color-error-text);
      font-family: var(--font-ui);
      font-size: var(--font-size-body-xs);
      font-weight: 600;
    }

    &__item,
    &__item:not(:last-child) {
      padding: 0.75rem;
      border: 1px solid var(--color-surface-highest);
      border-radius: var(--radius-xl);
      background: var(--color-surface-subtle);
    }

    &__item--urgent,
    &__item--urgent:not(:last-child) {
      border-color: color-mix(in srgb, var(--color-error) 20%, transparent);
      background: color-mix(in srgb, var(--color-error) 5%, transparent);
    }

    &__text {
      display: flex;
      flex: 1;
      flex-direction: column;
    }

    &__title {
      font-weight: 700;
    }

    &__course {
      font-size: var(--font-size-body-xs);
      line-height: 1rem;
    }

    // Badges on the left and the due time on the right, above the title. In the document the title
    // stays first, so that screen readers can go from heading to heading.
    &__meta {
      order: -1;
      column-gap: var(--space-xs);
      margin: 0 0 var(--space-sm);
    }

    &__due {
      order: 1;
      margin-left: auto;
      font-size: var(--font-size-body-xs);
    }

    &__item--urgent &__due {
      color: var(--color-error-text);
      font-weight: 700;
    }

    &__meta &__today {
      display: inline-flex;
    }
  }

  @media (max-width: bp.$mobile - 0.02px) {
    &__panel-alert {
      width: 1.5rem;
      height: 1.5rem;
      border-radius: var(--radius-full);
      font-size: 0.875rem;
    }

    &__text &__submit {
      display: flex;
      margin-top: 0.625rem;
      background: var(--color-surface-lowest);
      // The button's default red is too light for small text (#68).
      color: var(--color-error-text);
      font-size: var(--font-size-body-xs);
    }
  }
}
</style>
