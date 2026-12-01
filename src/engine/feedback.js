import { FEEDBACK_EMAIL } from './constants.js';

export const FORMSUBMIT_AJAX_ENDPOINT = `https://formsubmit.co/ajax/${FEEDBACK_EMAIL}`;

function isValidEmail(val) {
  return typeof val === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
}

/**
 * Build a detailed, structured FormSubmit JSON payload and mailto fallback URL
 * so incoming suggestions render cleanly in the recipient's inbox.
 */
export function buildSuggestionEmailData({
  topic = 'Feature Idea',
  name = '',
  email = '',
  message = '',
  mode = 'type',
  flowerType = 'poppy',
  paletteName = '',
  fontFamily = '',
  viewport = '',
  submittedAt = new Date().toLocaleString(),
}) {
  const cleanName = (name || '').trim();
  const cleanEmail = (email || '').trim();
  const cleanMsg = (message || '').trim();
  const studioMode = mode === 'poster' ? 'Poster Studio' : 'Type Mode';

  const subject = `[Type Bloom] ${topic} — Suggestion from ${cleanName || 'Community User'}`;

  const payload = {
    _subject: subject,
    _template: 'box',
    Category: topic,
    Name: cleanName || 'Anonymous',
    Email: cleanEmail || 'Not provided',
    'Suggestion / Improvement': cleanMsg,
    'Studio Mode': studioMode,
    'Flower Style': flowerType || 'poppy',
    ...(paletteName ? { Palette: paletteName } : {}),
    ...(fontFamily ? { Typography: fontFamily } : {}),
    ...(viewport ? { Viewport: viewport } : {}),
    'Submitted At': submittedAt,
    Source: 'Type Bloom (https://type-bloom.vercel.app/)',
  };

  if (isValidEmail(cleanEmail)) {
    payload._replyto = cleanEmail;
  }

  const plainBody = [
    '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━',
    '  TYPE BLOOM · SUGGESTION & IMPROVEMENT',
    '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━',
    '',
    `CATEGORY : ${topic}`,
    '',
    'SENDER DETAILS',
    `• Name   : ${cleanName || 'Not provided'}`,
    `• Email  : ${cleanEmail || 'Not provided'}`,
    '',
    'SUGGESTION / IMPROVEMENT',
    '----------------------------------------',
    cleanMsg,
    '----------------------------------------',
    '',
    'STUDIO CONTEXT',
    `• Mode       : ${studioMode}`,
    `• Flower     : ${flowerType || 'poppy'}`,
    paletteName ? `• Palette    : ${paletteName}` : null,
    fontFamily ? `• Typography : ${fontFamily}` : null,
    viewport ? `• Viewport   : ${viewport}` : null,
    `• Submitted  : ${submittedAt}`,
    '',
    '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━',
    'Sent via Type Bloom · https://type-bloom.vercel.app/',
  ]
    .filter((line) => line !== null)
    .join('\n');

  const mailtoUrl = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(plainBody)}`;

  return { payload, subject, plainBody, mailtoUrl };
}

/**
 * Send a suggestion directly to FEEDBACK_EMAIL via FormSubmit's AJAX JSON endpoint.
 */
export async function submitSuggestionEmail(details, fetchImpl = typeof fetch !== 'undefined' ? fetch : null) {
  const data = buildSuggestionEmailData(details);
  if (!fetchImpl) {
    return { ok: false, needsActivation: false, mailtoUrl: data.mailtoUrl, error: 'Fetch unavailable' };
  }

  try {
    const res = await fetchImpl(FORMSUBMIT_AJAX_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(data.payload),
    });

    let json = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }

    const msg = (json && typeof json.message === 'string' ? json.message : '').trim();
    const needsActivation = /activat/i.test(msg);
    const ok = res.ok && json && (json.success === true || json.success === 'true');

    return {
      ok,
      needsActivation,
      message: msg,
      mailtoUrl: data.mailtoUrl,
    };
  } catch (err) {
    return {
      ok: false,
      needsActivation: false,
      mailtoUrl: data.mailtoUrl,
      error: err?.message || 'Network error',
    };
  }
}
