<template>
  <div class="my-courses">
    <div class="my-courses__top">
      <UiBadge v-if="academicYear" variant="info" shape="tag">
        {{ $t('courses.academicYear', { year: academicYear }) }}
      </UiBadge>
      <NuxtLink to="/schedule" class="my-courses__back">
        <Icon name="lucide:arrow-left" aria-hidden="true" />
        {{ $t('courses.backToSchedule') }}
      </NuxtLink>
    </div>

    <header class="my-courses__header">
      <!-- In English it would only repeat the heading. -->
      <p v-if="locale === 'ja'" class="my-courses__eyebrow" lang="en" aria-hidden="true">
        {{ $t('courses.title', {}, { locale: 'en' }) }}
      </p>
      <h1 class="my-courses__heading">{{ $t('courses.title') }}</h1>
      <p class="my-courses__subtitle">{{ $t('courses.subtitle') }}</p>
    </header>

    <CoursesSaveBar
      class="my-courses__save"
      :status="saveStatus"
      :overlap-count="check.overlaps.length"
      @save="save"
      @reset="reset"
    />

    <div class="my-courses__grid">
      <CoursesCalendarInfo class="my-courses__info" />
      <CoursesSelectedPanel
        class="my-courses__panel my-courses__selected"
        :courses="courses"
        :selection="draft"
        :check="check"
        :status="loadStatus"
        :catalog-status="status"
        @remove="remove"
        @set-track="setTrack"
        @retry="load"
      />
      <CoursesCatalogPanel
        class="my-courses__panel my-courses__catalog"
        :courses="courses"
        :selection="draft"
        :status="status"
        :can-add="loadStatus === 'ready'"
        @add="add"
        @retry="refresh()"
      />
    </div>

    <CoursesLeaveDialog :open="isAskingToLeave" @answer="answerLeave" />
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  middleware: 'auth',
})

const { t, locale } = useI18n()

const { courses, status, refresh } = useCourses()
const {
  draft,
  loadStatus,
  status: saveStatus,
  isAskingToLeave,
  answerLeave,
  load,
  add,
  remove,
  setTrack,
  reset,
  save,
  giveUp,
} = useCourseSelection()
useAccountCheck(giveUp)

const check = computed(() => checkOverlaps(draft.value, courses.value))

/** Year the catalog was last checked for. */
const academicYear = computed(() =>
  courses.value.length > 0
    ? Math.max(...courses.value.map((course) => course.academicYear))
    : undefined,
)

useHead({ title: () => `${t('courses.title')} | ${t('common.brandTitle')}` })
</script>

<style scoped lang="scss">
@use '~/assets/styles/tokens/breakpoints' as bp;

.my-courses {
  display: flex;
  flex-direction: column;
  gap: var(--space-lg);

  &__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-md);
  }

  &__back {
    display: inline-flex;
    align-items: center;
    gap: var(--space-sm);
    margin-left: auto;
    padding: var(--space-sm) var(--space-md);
    border-radius: var(--radius-lg);
    background: var(--color-surface-container);
    color: var(--color-on-surface);
    font-family: var(--font-ui);
    font-size: var(--font-size-body-sm);
    font-weight: 600;
    line-height: 1.25rem;
    text-decoration: none;

    &:hover {
      background: var(--color-surface-high);
    }

    &:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
    }
  }

  &__header {
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
    padding: var(--space-lg-plus);
    border: 1px solid var(--color-outline-subtle);
    border-radius: var(--radius-lg);
    background: var(--color-surface-lowest);
    box-shadow: var(--shadow-surface);
  }

  &__eyebrow {
    margin: 0;
    color: var(--color-primary);
    font-family: var(--font-ui);
    font-size: var(--font-size-label-caps);
    font-weight: 700;
    letter-spacing: 0.05em;
    line-height: 1rem;
    text-transform: uppercase;
  }

  &__heading {
    margin: 0;
    font-family: var(--font-ui);
    font-size: var(--font-size-headline-md);
    font-weight: 700;
    line-height: 2rem;
  }

  &__subtitle {
    margin: 0;
    color: var(--color-on-surface-variant);
    font-size: var(--font-size-body-md);
    line-height: 1.5rem;
  }

  &__save {
    position: sticky;
    // Right below the top bar, and under its menus (z-index 10).
    top: 4.75rem;
    z-index: 4;
  }

  // Figma columns at 1280px: 381px and 547px.
  &__grid {
    display: grid;
    grid-template:
      'selected catalog' auto
      'info catalog' 1fr
      / minmax(0, 1fr) minmax(0, 1.434fr);
    gap: var(--space-lg) var(--space-lg-plus);
    align-items: start;
  }

  &__info {
    grid-area: info;
  }

  &__selected {
    grid-area: selected;
  }

  &__catalog {
    grid-area: catalog;
  }

  @media (max-width: bp.$tablet - 0.02px) {
    &__grid {
      grid-template: 'info' 'selected' 'catalog' / minmax(0, 1fr);
    }
  }

  @media (max-width: bp.$mobile - 0.02px) {
    gap: var(--space-md);

    &__top {
      flex-direction: row-reverse;
    }

    &__back {
      margin: 0 auto 0 0;
      padding: var(--space-sm) 0;
      background: none;
      color: var(--color-primary);
    }

    &__header {
      padding: 0;
      border: none;
      background: none;
      box-shadow: none;
    }

    // Not in the mobile mockup.
    &__eyebrow {
      display: none;
    }

    &__heading {
      font-size: var(--font-size-headline-sm);
      line-height: 1.75rem;
    }

    &__subtitle {
      font-size: var(--font-size-body-sm);
      line-height: 1.25rem;
    }

    // The cards lie on the page itself. Doubled to outrank UiCard's own surface.
    &__panel#{&}__panel {
      padding: 0;
      border: none;
      background: none;
      box-shadow: none;
    }

    // At the end of the page and stuck above the tab bar, so it never covers the last card.
    &__save {
      order: 1;
      top: auto;
      bottom: calc(var(--app-bottom-nav-height) + env(safe-area-inset-bottom) + var(--space-sm));
    }
  }
}

// Keeps the focused control clear of the save bar as well as of the layout's own bars.
:global(html:has(.app-layout .my-courses)) {
  scroll-padding-top: 11rem;
}

@media (max-width: bp.$mobile - 0.02px) {
  :global(html:has(.app-layout .my-courses)) {
    scroll-padding-top: 4rem;
    scroll-padding-bottom: calc(12rem + env(safe-area-inset-bottom));
  }
}

// On a low screen (a phone on its side) or with enlarged text a stuck bar would cover the lists.
// `rem` here is the browser's text size: the widths match a 390px phone from about 136% and a 768px
// tablet from 120%, never at 100%.
@media (max-height: 30rem), (max-width: 18rem), (min-width: bp.$mobile) and (max-width: 40rem) {
  .my-courses .my-courses__save {
    position: static;
    // Where it is in the document, so that the Tab key does not jump over the lists.
    order: 0;
  }

  // Only the layout's own bars are left to keep clear of.
  :global(html:has(.app-layout .my-courses)) {
    scroll-padding-top: 5rem;
    scroll-padding-bottom: calc(4rem + env(safe-area-inset-bottom));
  }
}
</style>
