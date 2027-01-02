<template>
  <article class="schedule-class">
    <div class="schedule-class__head">
      <div class="schedule-class__info">
        <UiBadge
          class="schedule-class__delivery"
          :class="{ 'schedule-class__delivery--remote': isRemote }"
          :variant="delivery.variant"
          shape="tag"
          size="sm"
        >
          {{ $t(delivery.labelKey) }}
        </UiBadge>
        <h3 class="schedule-class__title">{{ item.title }}</h3>
        <p v-if="item.teacher" class="schedule-class__meta">
          <Icon name="lucide:user" class="schedule-class__icon" aria-hidden="true" />
          {{ item.teacher }}
        </p>
      </div>

      <div class="schedule-class__when">
        <span class="schedule-class__time">{{ item.startTime }} - {{ item.endTime }}</span>
        <span v-if="period" class="schedule-class__period">{{ period }}</span>
      </div>
    </div>

    <div v-if="showRoom || isRemote" class="schedule-class__foot">
      <div class="schedule-class__places">
        <p v-if="showRoom" class="schedule-class__meta">
          <Icon name="lucide:map-pin" class="schedule-class__icon" aria-hidden="true" />
          {{ item.room }}
        </p>
        <p v-if="meetingUrl" class="schedule-class__meta">
          <Icon name="lucide:video" class="schedule-class__icon" aria-hidden="true" />
          {{ getMeetingService(meetingUrl) ?? $t('schedule.classCard.onlineMeeting') }}
        </p>
      </div>

      <UiButton
        v-if="meetingUrl"
        class="schedule-class__join"
        :href="meetingUrl"
        target="_blank"
        rel="noopener noreferrer"
        :aria-label="$t('schedule.classCard.joinClass', { title: item.title })"
      >
        <template #icon>
          <Icon name="lucide:video" aria-hidden="true" />
        </template>
        {{ $t('schedule.classCard.join') }}
      </UiButton>

      <p v-else-if="isRemote" class="schedule-class__hint">
        <template v-if="eventUrl">
          {{ $t('schedule.classCard.linkHint') }}
          <a
            class="schedule-class__hint-link"
            :href="eventUrl"
            target="_blank"
            rel="noopener noreferrer"
            >{{ $t('schedule.classCard.openEvent') }}</a
          >
        </template>
        <!-- A subscribed calendar cannot be edited, so there is nowhere to paste the link. -->
        <template v-else>{{ $t('schedule.classCard.linkOnMoodle') }}</template>
      </p>
    </div>
  </article>
</template>

<script setup lang="ts">
const props = defineProps<{ item: ScheduleClass }>()

const DELIVERY = {
  online: { labelKey: 'schedule.classCard.online', variant: 'info' },
  classroom: { labelKey: 'schedule.classCard.classroom', variant: 'outline' },
  hybrid: { labelKey: 'schedule.classCard.hybrid', variant: 'info' },
} as const

const { t } = useI18n()

const delivery = computed(() => DELIVERY[props.item.delivery])
/** The class can be joined online, so it needs a meeting link or the hint to add one. */
const isRemote = computed(() => props.item.delivery !== 'classroom')
const meetingUrl = computed(() => (isRemote.value ? toSafeLink(props.item.meetingUrl) : null))
const eventUrl = computed(() => toSafeLink(props.item.eventUrl))
const showRoom = computed(() => props.item.delivery !== 'online' && Boolean(props.item.room))

const period = computed(() => {
  const { periods } = props.item
  if (!periods) return null

  return periods.first === periods.last
    ? t('schedule.classCard.period', { period: periods.first })
    : t('schedule.classCard.periodRange', { first: periods.first, last: periods.last })
})
</script>

<style scoped lang="scss">
@use '~/assets/styles/tokens/breakpoints' as bp;

.schedule-class {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  padding: var(--space-md);
  border: 1px solid var(--color-surface-highest);
  border-radius: var(--radius-lg);
  background: var(--color-surface-lowest);
  box-shadow: var(--shadow-chip);
  font-family: var(--font-ui);
  font-size: var(--font-size-body-sm);
  line-height: 1.25rem;

  // The time moves below the text when the card is narrow or the text is enlarged.
  &__head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: var(--space-xs);
  }

  &__info {
    display: flex;
    flex: 1 1 9rem;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.21875rem;
    min-width: 0;
    padding-top: 0.375rem;
  }

  &__title {
    margin: 0;
    font-size: inherit;
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
    margin: 0;
    color: var(--color-on-surface-variant);
    overflow-wrap: anywhere;
  }

  &__icon {
    flex-shrink: 0;
    font-size: var(--font-size-body-xs);
  }

  &__when {
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    align-items: flex-end;
    margin-left: auto;
  }

  &__time {
    font-weight: 600;
  }

  &__period {
    color: var(--color-on-surface-variant);
  }

  &__foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-sm);
    padding-top: var(--space-md);
    border-top: 1px solid var(--color-surface-high);
  }

  &__places {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    min-width: 0;

    &:empty {
      display: none;
    }
  }

  // `& &__x` outranks UiButton's own rules regardless of stylesheet order.
  & &__join {
    gap: var(--space-xs);
    padding-block: 0.4375rem;
    font-size: var(--font-size-label-caps);
    font-weight: 700;
    line-height: 1rem;
    letter-spacing: 0.05em;
  }

  &__hint {
    flex-basis: 100%;
    margin: 0;
    color: var(--color-on-surface-variant);
    font-size: var(--font-size-body-xs);
    line-height: 1.125rem;
  }

  &__hint-link {
    color: var(--color-primary);
    font-weight: 600;

    &:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
    }
  }

  // Desktop mockup (Figma 90:428): flat badges and the lighter blue of the Online badge.
  @media (min-width: bp.$tablet) {
    & &__delivery {
      border-color: transparent;
    }

    & &__delivery--remote {
      background: color-mix(in srgb, var(--color-primary-container) 16%, transparent);
      color: var(--color-primary);
    }

    & &__join:not(:hover) {
      background: var(--color-primary-container);
    }
  }

  // Tablet and mobile mockups: time and delivery, title, details and the button, one under another.
  // The groups dissolve, so that their parts line up in the card itself.
  @media (max-width: bp.$tablet - 0.02px) {
    flex-flow: row wrap;
    align-items: center;
    gap: var(--space-sm);
    border-radius: var(--radius-xl);

    &__head,
    &__info,
    &__foot,
    &__places {
      display: contents;
    }

    &__when {
      flex-direction: row-reverse;
      gap: var(--space-xs);
      order: -2;
      margin: 0;
      padding: var(--space-xs) var(--space-sm);
      border-radius: var(--radius-md);
      background: var(--color-surface-container);
      color: var(--color-on-surface-strong);
      font-size: var(--font-size-body-xs);
      line-height: 1rem;
    }

    &__period {
      color: inherit;
      font-weight: 600;
    }

    & &__delivery {
      order: -1;
      padding: 0.1875rem var(--space-sm);
      border-radius: var(--radius-md);
      font-size: var(--font-size-body-xs);
      line-height: 1rem;
    }

    &__title {
      flex-basis: 100%;
      font-size: var(--font-size-body-md);
      line-height: 1.5rem;
    }

    &__meta {
      margin-right: var(--space-sm);
      font-size: var(--font-size-body-xs);
      line-height: 1rem;
    }

    & &__join {
      margin-left: auto;
      border-radius: var(--radius-lg);
    }
  }

  @media (max-width: bp.$mobile - 0.02px) {
    &__delivery {
      margin-left: auto;
    }

    & &__join {
      flex-basis: 100%;
      min-height: 2.75rem;
      margin-top: var(--space-xs);
      border-radius: var(--radius-xl);
      font-size: var(--font-size-body-sm);
      letter-spacing: normal;
    }
  }
}
</style>
