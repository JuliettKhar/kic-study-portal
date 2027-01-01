<template>
  <SchedulePanel
    :title="title"
    :status="status"
    :empty="classes.length === 0"
    :empty-text="$t('schedule.classes.empty')"
    :error-text="errorText"
  >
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
.day-classes {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
