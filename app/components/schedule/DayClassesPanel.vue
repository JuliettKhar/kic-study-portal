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
    <template v-if="isToday" #actions>
      <UiBadge class="day-classes-panel__today" variant="warning" dot>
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
  status: ScheduleStatus
  /** Shown when `status` is `error`. */
  errorText: string
}>()

const { t, localeProperties } = useI18n()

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
