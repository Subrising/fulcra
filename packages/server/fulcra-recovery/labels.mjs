/**
 * Auto-resume after a usage limit. The host writes LIMIT_RESUME_AT_LABEL (ISO time, empty when none) on a session
 * while a resume is queued; a session carrying LIMIT_RESUME_OPT_OUT_LABEL = "off" is never auto-resumed. Both ride
 * the existing agent labels, so no wire message changed.
 */
export const LIMIT_RESUME_REASON_LABEL = "fulcra.resume-reason";
export const LIMIT_RESUME_AT_LABEL = "fulcra.limit-resume-at";
export const LIMIT_RESUME_OPT_OUT_LABEL = "fulcra.limit-resume";
export const LIMIT_RESUME_PROMPT =
  "The usage retry time has arrived. Check the last result before continuing. Quota availability is unconfirmed.";
export const INTERRUPTED_RESUME_PROMPT =
  "The daemon restarted while you were working. Check your working tree and receipts, then continue where you left off; do not repeat an external action unless you verified it did not happen.";
export const NETWORK_RESUME_PROMPT =
  "The previous turn stopped after a temporary network failure. Check your working tree and receipts, then continue where you left off; do not repeat an external action unless you verified it did not happen.";
