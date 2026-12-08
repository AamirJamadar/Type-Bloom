import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { submitSuggestionEmail } from '../engine/feedback';
import {
  loadSessionSuggestionDraft,
  saveSessionSuggestionDraft,
} from '../engine/session';

const EMPTY_DRAFT = {
  topic: 'Feature Idea',
  name: '',
  email: '',
  message: '',
};

const SUGGESTION_TOPICS = [
  {
    id: 'Feature Idea',
    label: 'Feature',
    icon: (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3l1.9 5.2L19 10l-5.1 1.8L12 17l-1.9-5.2L5 10l5.1-1.8L12 3z" />
      </svg>
    ),
  },
  {
    id: 'UI / Design',
    label: 'UI / Design',
    icon: (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="13.5" cy="6.5" r="2.5" />
        <circle cx="17.5" cy="15.5" r="2.5" />
        <circle cx="8.5" cy="15.5" r="2.5" />
        <path d="M12 2a10 10 0 1 0 10 10" />
      </svg>
    ),
  },
  {
    id: 'New Flower',
    label: 'New Flower',
    icon: (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="2.5" />
        <path d="M12 3a2.5 2.5 0 0 1 2.5 2.5C14.5 7 12 9.5 12 9.5S9.5 7 9.5 5.5A2.5 2.5 0 0 1 12 3z" />
        <path d="M12 21a2.5 2.5 0 0 1-2.5-2.5C9.5 17 12 14.5 12 14.5s2.5 2.5 2.5 4A2.5 2.5 0 0 1 12 21z" />
        <path d="M3 12a2.5 2.5 0 0 1 2.5-2.5C7 9.5 9.5 12 9.5 12S7 14.5 5.5 14.5A2.5 2.5 0 0 1 3 12z" />
        <path d="M21 12a2.5 2.5 0 0 1-2.5 2.5C17 14.5 14.5 12 14.5 12s2.5-2.5 4-2.5A2.5 2.5 0 0 1 21 12z" />
      </svg>
    ),
  },
  {
    id: 'Improvement',
    label: 'Improvement',
    icon: (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
        <polyline points="17 6 23 6 23 12" />
      </svg>
    ),
  },
];

export default function SuggestionsWidget({
  open,
  setOpen,
  mode,
  flowerType,
  paletteName,
  fontFamily,
  onNotify,
}) {
  const [draft, setDraft] = useState(() => loadSessionSuggestionDraft());
  const [submitting, setSubmitting] = useState(false);
  const [needsMessage, setNeedsMessage] = useState(false);
  const [shakeTick, setShakeTick] = useState(0);
  const containerRef = useRef(null);
  const textareaRef = useRef(null);

  // Temporarily persist draft in sessionStorage until the site/tab is closed
  useEffect(() => {
    saveSessionSuggestionDraft(draft);
  }, [draft]);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onOutsidePointer = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', onOutsidePointer, true);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('pointerdown', onOutsidePointer, true);
      window.removeEventListener('keydown', onEsc);
    };
  }, [open, setOpen]);

  const openMailFallback = (mailtoUrl) => {
    try {
      const link = document.createElement('a');
      link.href = mailtoUrl;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      window.location.href = mailtoUrl;
    }
  };

  const handleSendEmail = async (e) => {
    e.preventDefault();
    if (submitting) return;

    if (!draft.message.trim()) {
      setNeedsMessage(true);
      setShakeTick((t) => t + 1);
      textareaRef.current?.focus();
      onNotify?.('Please write a suggestion or improvement first');
      setTimeout(() => setNeedsMessage(false), 1200);
      return;
    }

    setSubmitting(true);
    const viewport =
      typeof window !== 'undefined' ? `${window.innerWidth} × ${window.innerHeight}` : '';

    const result = await submitSuggestionEmail({
      topic: draft.topic,
      name: draft.name,
      email: draft.email,
      message: draft.message,
      mode,
      flowerType,
      paletteName,
      fontFamily,
      viewport,
    });

    setSubmitting(false);

    if (result.ok) {
      setDraft({ ...EMPTY_DRAFT });
      saveSessionSuggestionDraft(EMPTY_DRAFT);
      setOpen(false);
      onNotify?.('Email sent! Thank you for your suggestion');
      return;
    }

    if (result.needsActivation) {
      onNotify?.('Activation email sent to Aamir — please confirm once in Gmail');
      return;
    }

    // Fallback to mailto: if offline or network blocked
    setDraft({ ...EMPTY_DRAFT });
    saveSessionSuggestionDraft(EMPTY_DRAFT);
    setOpen(false);
    onNotify?.('Opening email client with your suggestion');
    openMailFallback(result.mailtoUrl);
  };

  // In Poster mode, only render when the popover is opened from the sidebar
  if (mode === 'poster' && !open) return null;

  return (
    <div
      className="suggestions-left-corner"
      ref={containerRef}
      style={mode === 'poster' ? { zIndex: 35 } : undefined}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <AnimatePresence>
        {open && (
          <motion.form
            className="suggestions-popover tg-ui-scroll"
            data-lg=""
            role="dialog"
            aria-label="Suggestions and improvements"
            onSubmit={handleSendEmail}
            initial={{ opacity: 0, y: 12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 440, damping: 32 }}
          >
            <div className="settings-header">
              <div className="settings-header-left">
                <span className="settings-header-dot" />
                <span className="settings-header-title">SUGGESTIONS</span>
                <span className="suggestions-header-badge">Email</span>
              </div>
              <button
                type="button"
                className="settings-close-btn"
                onClick={() => setOpen(false)}
                aria-label="Close suggestions"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <p className="suggestions-subtitle">
              Share an idea, flower species, or improvement directly with the creator.
            </p>

            <div className="suggestions-topic-grid" role="group" aria-label="Suggestion category">
              {SUGGESTION_TOPICS.map((topic) => {
                const activeTopic = draft.topic === topic.id;
                return (
                  <button
                    key={topic.id}
                    type="button"
                    aria-pressed={activeTopic}
                    className={`suggestions-topic-chip ${activeTopic ? 'active' : ''}`}
                    onClick={() => setDraft((prev) => ({ ...prev, topic: topic.id }))}
                  >
                    {activeTopic && (
                      <motion.span
                        layoutId="suggestionTopicPill"
                        className="settings-chip-bg"
                        transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                      />
                    )}
                    <span className="suggestions-topic-content">
                      {topic.icon}
                      <span>{topic.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="suggestions-field-group">
              <div className="suggestions-identity-grid">
                <div className="suggestions-field">
                  <label htmlFor="tg-suggestion-name" className="suggestions-label">
                    <span>Name</span>
                    <span className="suggestions-optional">Optional</span>
                  </label>
                  <input
                    id="tg-suggestion-name"
                    type="text"
                    className="suggestions-input"
                    placeholder="Alex"
                    value={draft.name}
                    onChange={(e) => setDraft((prev) => ({ ...prev, name: e.target.value }))}
                  />
                </div>

                <div className="suggestions-field">
                  <label htmlFor="tg-suggestion-email" className="suggestions-label">
                    <span>Email</span>
                    <span className="suggestions-optional">Optional</span>
                  </label>
                  <input
                    id="tg-suggestion-email"
                    type="email"
                    className="suggestions-input"
                    placeholder="alex@mail.com"
                    value={draft.email}
                    onChange={(e) => setDraft((prev) => ({ ...prev, email: e.target.value }))}
                  />
                </div>
              </div>

              <motion.div
                key={shakeTick}
                className="suggestions-field"
                animate={shakeTick > 0 ? { x: [0, -5, 5, -3, 3, 0] } : undefined}
                transition={{ duration: 0.3 }}
              >
                <label htmlFor="tg-suggestion-body" className="suggestions-label">
                  <span>Suggestion or Improvement</span>
                  {draft.message.length > 0 && (
                    <button
                      type="button"
                      className="suggestions-clear-link"
                      onClick={() => setDraft((prev) => ({ ...prev, message: '' }))}
                    >
                      Clear
                    </button>
                  )}
                </label>
                <textarea
                  ref={textareaRef}
                  id="tg-suggestion-body"
                  className={`suggestions-textarea tg-ui-scroll ${needsMessage ? 'needs-input' : ''}`}
                  rows={3}
                  placeholder="Tell us what would make Type Bloom even better..."
                  value={draft.message}
                  onChange={(e) => {
                    if (needsMessage) setNeedsMessage(false);
                    setDraft((prev) => ({ ...prev, message: e.target.value }));
                  }}
                />
              </motion.div>

              <div className="suggestions-meta-row">
                <span className="suggestions-session-tag">
                  <span className="suggestions-session-dot" aria-hidden="true" />
                  Saved for this session
                </span>
                <span className="suggestions-char-count">{draft.message.length} chars</span>
              </div>
            </div>

            <div className="suggestions-actions">
              <button
                type="submit"
                disabled={submitting}
                className="suggestions-send-btn"
              >
                <svg
                  className="suggestions-send-icon"
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
                <span>{submitting ? 'Sending Email…' : 'Send Email'}</span>
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {mode !== 'poster' && (
        <motion.button
          type="button"
          className={`suggestions-trigger-pill ${open ? 'active' : ''}`}
          data-lg=""
          aria-expanded={open}
          aria-label="Suggestions and improvements"
          title="Suggestions & Improvements — Send Email"
          onClick={(e) => {
            e.stopPropagation();
            setOpen((prev) => !prev);
          }}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          whileHover={{ y: -1, scale: 1.03 }}
          whileTap={{ scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 520, damping: 32 }}
        >
          <svg
            className="suggestions-trigger-icon"
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="22" y1="2" x2="11" y2="13" />
            <polygon points="22 2 15 22 11 13 2 9 22 2" />
          </svg>
          <span>SUGGESTIONS</span>
        </motion.button>
      )}
    </div>
  );
}
