<template>
  <SchedulePanel
    ref="panel"
    tabindex="-1"
    :title="$t('schedule.deadlines.title')"
    icon="lucide:clipboard-clock"
    icon-tone="tertiary"
    :status="status"
    :empty="deadlines.length === 0"
    :empty-text="
      incomplete ? $t('schedule.deadlines.emptyIncomplete') : $t('schedule.deadlines.empty')
    "
    :error-text="errorText"
  >
    <ul :id="listId" class="schedule-deadlines">
      <li v-for="item in visible" :key="item.id" class="schedule-deadlines__item">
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
              class="schedule-deadlines__link"
              :href="item.url"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ item.title }}
              <Icon
                name="lucide:external-link"
                class="schedule-deadlines__icon"
                :aria-label="$t('schedule.deadlines.opensClassroom')"
              />
            </a>
            <template v-else>{{ item.title }}</template>
          </h3>
          <p class="schedule-deadlines__course">{{ item.course }}</p>
          <p class="schedule-deadlines__meta">
            <span class="schedule-deadlines__due">{{ formatDue(item) }}</span>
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
/** The time comes from the server as `HH:mm`, so `24:00` and the 24-hour format stay as they are. */
const formatDue = ({ date, time }: Deadline) =>
  `${formatJstDate(date, language.value, { month: 'short', day: 'numeric', weekday: 'short' })} ${time}`
</script>

<style scoped lang="scss">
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

  &__icon {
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
}
</style>
