<template>
  <SchedulePanel
    class="day-classes-panel"
    :title="title"
    icon="lucide:clock"
    :status="status"
    :empty="classes.length === 0"
    :empty-text="$t('schedule.classes.empty')"
    :error-text="errorText"
  >
    <template v-if="term || isToday" #actions>
      <UiBadge v-if="term" class="day-classes-panel__term" variant="info" shape="tag">
        <span class="day-classes-panel__sr-only">{{ $t('schedule.term') }}</span>
        {{ formatTerm(term) }}
      </UiBadge>
      <UiBadge v-if="isToday" class="day-classes-panel__today" variant="warning" dot>
        {{ $t('dashboard.todayClasses.todayBadge') }}
      </UiBadge>
    </template>

    <ul class="day-classes">
      <li v-for="item in classes" :key="item.id">
        <ScheduleClassCard :item="item" />
      </li>
    </ul>
  </SchedulePanel>
</template>

<script setup lang="ts">
const props = defineProps<{
  /** Selected JST day, `YYYY-MM-DD`. */
  date: string
  isToday: boolean
  classes: ScheduleClass[]
  /** Term of the day as in the catalog; absent between two terms. */
  term?: string
  status: ScheduleStatus
  /** Shown when `status` is `error`. */
  errorText: string
}>()

const { t, localeProperties } = useI18n()
const { formatTerm } = useCourseText()

const title = computed(() =>
  props.isToday
    ? t('schedule.classes.today')
    : t('schedule.classes.onDate', {
        date: formatJstDate(props.date, localeProperties.value.language ?? 'ja-JP', {
          month: 'short',
          day: 'numeric',
        }),
      }),
)
</script>

<style scoped lang="scss">
@use '~/assets/styles/tokens/breakpoints' as bp;

// The icon and the badge are in the tablet and mobile mockups only.
@media (min-width: bp.$tablet) {
  .day-classes-panel :deep(.ui-card__icon),
  .day-classes-panel .day-classes-panel__today {
    display: none;
  }

  // Flat, like the badges of the class cards below it.
  .day-classes-panel .day-classes-panel__term {
    border-color: transparent;
    background: color-mix(in srgb, var(--color-primary-container) 16%, transparent);
    color: var(--color-primary);
  }
}

.day-classes-panel__sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

// The term and "Today" stay together; a long date in the title wraps instead.
.day-classes-panel :deep(.ui-card__header) {
  gap: var(--space-sm);
}

// Mobile mockup: the class cards lie on the page itself.
@media (max-width: bp.$mobile - 0.02px) {
  .day-classes-panel.ui-card {
    padding: 0;
    border: none;
    background: none;
    box-shadow: none;
    backdrop-filter: none;
  }
}

.day-classes {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
