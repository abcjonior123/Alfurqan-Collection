import type { AppSubscriptionPlan, InteractiveCourse } from './interactiveCoursesData';

export const DEFAULT_APP_SUBSCRIPTION_PLANS: AppSubscriptionPlan[] = [
  {
    id: 'app-monthly',
    name: 'Monthly Spoken Arabic Pass',
    billingCycle: 'monthly',
    priceUsd: 12,
    compareAtUsd: 19,
    badgeText: 'Flexible Monthly',
    features: [
      'Unlock all 200 Levels of Spoken Arabic (Beginner to Mastery)',
      '1,800+ illustrated vocabulary, Parts of Speech, Verb & dialogue pages',
      'Multi-voice Al-Noor Family audio + mic speaking drills & XP tracking',
    ],
  },
  {
    id: 'app-yearly',
    name: 'Annual Spoken Arabic Pass',
    billingCycle: 'yearly',
    priceUsd: 89,
    compareAtUsd: 144,
    badgeText: 'Best Value · Save 38%',
    features: [
      'Full 12-month access to all 200 Spoken Arabic Mastery Levels',
      'Age & gender-matched native Fusha Arabic voices (slow & normal)',
      'Complete Parts of Speech, Verbs curriculum & family story dialogues',
    ],
  },
];

export const SEED_INTERACTIVE_COURSE_PREVIEWS: InteractiveCourse[] = [
  {
    id: 'spoken-arabic-interactive',
    slug: 'spoken-arabic-interactive',
    title: 'Spoken Arabic · Interactive Mastery App',
    arabicTitle: 'تَعَلُّمُ اللُّغَةِ الْعَرَبِيَّةِ الْمُحَادَثَةِ',
    category: 'Interactive Spoken Arabic · All Ages',
    badgeText: '200 Levels · Levels 1–3 Free',
    summary:
      'Learn Spoken Arabic from beginner to fluent across 200 interactive levels (10 complete stages) with illustrated scenes, age-matched native voices, Al-Noor Family dialogues, Parts of Speech, Verbs, and speaking drills.',
    targetAudience:
      'Kids (ages 6+), Teens, Parents, Travellers, Revert Muslims & Professionals',
    totalLevelsCount: 200,
    freeLessonsCount: 6,
    levels: [],
  },
];
