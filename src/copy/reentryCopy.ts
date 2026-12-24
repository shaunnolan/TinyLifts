import { formatWeightKg } from './weight';

export type ReentryTierCopyId =
  | 'couple-of-weeks'
  | 'little-while'
  | 'fresh-start';

export const REENTRY_TIER_COPY: Record<
  ReentryTierCopyId,
  { headline: string; dropLabel: string; easeCtaLabel: string }
> = {
  'couple-of-weeks': {
    headline: 'Been a couple of weeks',
    dropLabel: '−10%',
    easeCtaLabel: 'Ease back in (−10%)',
  },
  'little-while': {
    headline: 'Been a little while',
    dropLabel: '−20%',
    easeCtaLabel: 'Ease back in (−20%)',
  },
  'fresh-start': {
    headline: 'Welcome back — fresh start',
    dropLabel: '−30%',
    easeCtaLabel: 'Ease back in (−30%)',
  },
};

export const REENTRY_CARD_COPY = {
  body: 'Easing down slightly helps your first session back feel smooth. Adjust all lifts, keep going as-is, or pick your own weights.',
  keepCurrentWeights: 'Keep current weights',
  pickOwnWeight: 'Pick my own weight…',
  keepAck: 'Got it — keeping your current weights.',
  easeAck: 'All lifts eased back — ready when you are.',
  saveAck: 'Weights saved — ready when you are.',
  undoLabel: 'Undo',
} as const;

export const REENTRY_ACK_COPY = {
  keepMessage: REENTRY_CARD_COPY.keepAck,
  easeMessage: REENTRY_CARD_COPY.easeAck,
  saveMessage: REENTRY_CARD_COPY.saveAck,
  undoLabel: REENTRY_CARD_COPY.undoLabel,
} as const;

export function formatReentryDropLabel(dropPct: number): string {
  const pct = Math.round(dropPct * 100);
  return `−${pct}%`;
}

export function formatReentryEaseCtaLabel(dropPct: number): string {
  return `Ease back in (${formatReentryDropLabel(dropPct)})`;
}

export function getReentryTierCopy(tierId: ReentryTierCopyId) {
  return REENTRY_TIER_COPY[tierId];
}

export function formatReentryHeadline(tierId: ReentryTierCopyId): string {
  return REENTRY_TIER_COPY[tierId].headline;
}

/** e.g. "Squat: 70 kg → 62 kg"; returns null when nothing changed. */
export function formatReentryPreviewLine(
  liftName: string,
  currentWeightKg: number,
  suggestedWeightKg: number
): string | null {
  if (Math.abs(currentWeightKg - suggestedWeightKg) < 1e-9) {
    return null;
  }
  return `${liftName}: ${formatWeightKg(
    currentWeightKg
  )} kg → ${formatWeightKg(suggestedWeightKg)} kg`;
}

export const REENTRY_COPY_POLICY = {
  /** Never render an exact elapsed day/week/month count in re-entry UI copy. */
  exactDayCountPattern: /\b\d+\+?\s*[- ]?\s*(?:days?|weeks?|months?)\b/i,
  /** Calm, zero-guilt tone terms that must never appear in re-entry copy. */
  bannedToneTerms: [
    'failed',
    'failure',
    'missed',
    'overdue',
    'broken',
    'punishment',
    'punished',
    'lazy',
    'pathetic',
  ],
  /** Retired pre-#43 copy that must not return to the re-entry UI. */
  removedLegacyCopy: [
    'Good to see you back. No penalties, no catch-up needed.',
    '15–20%',
    "Let's ease back in at 55 kg today to keep things smooth.",
    'Ease in at 55 kg',
    'Stick to planned 65 kg',
  ],
} as const;
