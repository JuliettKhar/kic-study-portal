<template>
  <!-- A plain link: sign-in is a server route that redirects to Google. -->
  <a v-if="notice === 'grantAccess'" class="schedule-notice__link" href="/auth/google">
    {{ $t('schedule.notice.grantAccess') }}
  </a>
  <p v-else-if="notice === 'incomplete'" class="schedule-notice__text">
    {{ $t('schedule.notice.incomplete') }}
  </p>
  <p v-else-if="notice === 'noClasses'" class="schedule-notice__text">
    {{ $t('schedule.notice.noClasses') }}
  </p>
  <div v-else>
    <p class="schedule-notice__text">
      {{ $t('schedule.notice.noClasses') }} {{ $t('schedule.notice.chooseCourses') }}
      <NuxtLink class="schedule-notice__link" to="/settings/courses">
        {{ $t('common.myCourses') }}
      </NuxtLink>
    </p>
    <p class="schedule-notice__text">{{ $t('schedule.notice.copyClasses') }}</p>
  </div>
</template>

<script setup lang="ts">
/** `noCourses`: nothing to show, and no courses selected yet. */
defineProps<{ notice: 'grantAccess' | 'incomplete' | 'noClasses' | 'noCourses' }>()
</script>

<style scoped lang="scss">
.schedule-notice {
  &__text {
    margin: 0;

    & + & {
      margin-top: var(--space-sm);
    }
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
