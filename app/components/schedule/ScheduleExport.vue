<template>
  <UiCard variant="glass" :title="$t('schedule.export.title')" icon="lucide:calendar-days">
    <p v-if="status === 'noCourses'" class="schedule-export__text">
      {{ $t('schedule.export.noCourses') }}
      <NuxtLink class="schedule-export__link" to="/settings/courses">
        {{ $t('common.myCourses') }}
      </NuxtLink>
    </p>
    <template v-else>
      <p class="schedule-export__text">{{ $t('schedule.export.content') }}</p>
      <p class="schedule-export__text">{{ $t('schedule.export.snapshot') }}</p>
      <!-- Stays focusable while the file is on its way; the composable ignores the clicks. -->
      <UiButton
        class="schedule-export__button"
        variant="outline"
        :aria-disabled="status === 'loading'"
        @click="$emit('download')"
      >
        <template #icon>
          <Icon name="lucide:download" aria-hidden="true" />
        </template>
        {{ isFailed ? $t('schedule.export.retry') : $t('schedule.export.download') }}
      </UiButton>
      <!-- Always there, so that screen readers announce what appears in it. -->
      <div class="schedule-export__result" role="status">
        <p v-if="message" class="schedule-export__text" :class="{ 'is-problem': isProblem }">
          {{ message }}
          <!-- A plain link: sign-in is a server route that redirects to Google. -->
          <a v-if="status === 'scopeMissing'" class="schedule-export__link" href="/auth/google">
            {{ $t('schedule.notice.grantAccess') }}
          </a>
          <NuxtLink
            v-else-if="status === 'error' || status === 'empty'"
            class="schedule-export__link"
            to="/settings/courses"
          >
            {{ $t('common.myCourses') }}
          </NuxtLink>
        </p>
      </div>
    </template>
  </UiCard>
</template>

<script setup lang="ts">
import type { ScheduleExportStatus } from '~/composables/useScheduleExport'

const props = defineProps<{ status: ScheduleExportStatus }>()
defineEmits<{ download: [] }>()

const { t } = useI18n()

const isFailed = computed(() => props.status === 'error')
const isProblem = computed(() => ['error', 'scopeMissing', 'doneIncomplete'].includes(props.status))
const message = computed(() => {
  switch (props.status) {
    case 'loading':
      return t('schedule.export.loading')
    case 'done':
      return t('schedule.export.done')
    case 'doneIncomplete':
      return t('schedule.export.doneIncomplete')
    case 'empty':
      return t('schedule.export.empty')
    case 'scopeMissing':
      return t('schedule.errors.scopeMissing')
    case 'error':
      return t('schedule.export.error')
    default:
      return ''
  }
})
</script>

<style scoped lang="scss">
.schedule-export {
  &__text {
    margin: 0 0 var(--space-sm);
    color: var(--color-on-surface-variant);
    font-family: var(--font-ui);
    font-size: var(--font-size-body-sm);
    line-height: 1.25rem;

    &.is-problem {
      color: var(--color-on-surface);
      font-weight: 600;
    }
  }

  &__result > &__text {
    margin: var(--space-sm) 0 0;
  }

  &__link {
    color: var(--color-primary);
    font-weight: 600;

    &:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
    }
  }
}
</style>
