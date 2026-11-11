export type OnboardingSlideKey = 'find' | 'reserve' | 'pickup';

export type OnboardingSlide = {
  key: OnboardingSlideKey;
  titleKey: `onboarding.slides.${OnboardingSlideKey}.title`;
  bodyKey: `onboarding.slides.${OnboardingSlideKey}.body`;
  /** Short label for the step rail. */
  stepKey: `onboarding.steps.${OnboardingSlideKey}`;
};

/**
 * One config array: the pager, the step rail and the drawn stage scenes all read this. The artwork
 * is SVG drawn from theme tokens (OnboardingScene), so there is no image asset to maintain.
 */
export const ONBOARDING_SLIDES: readonly OnboardingSlide[] = [
  {
    key: 'find',
    titleKey: 'onboarding.slides.find.title',
    bodyKey: 'onboarding.slides.find.body',
    stepKey: 'onboarding.steps.find',
  },
  {
    key: 'reserve',
    titleKey: 'onboarding.slides.reserve.title',
    bodyKey: 'onboarding.slides.reserve.body',
    stepKey: 'onboarding.steps.reserve',
  },
  {
    key: 'pickup',
    titleKey: 'onboarding.slides.pickup.title',
    bodyKey: 'onboarding.slides.pickup.body',
    stepKey: 'onboarding.steps.pickup',
  },
];
