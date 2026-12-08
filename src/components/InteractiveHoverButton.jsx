import React from 'react';
import '../styles/interactiveHoverButton.css';

export function InteractiveHoverButton({
  text = 'Bugs',
  hoverText = 'AamirJamadar',
  href = 'https://github.com/AamirJamadar',
  className = '',
  onClick,
  ...props
}) {
  const handleClick = (e) => {
    if (onClick) onClick(e);
  };

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`interactive-hover-btn ${className}`}
      data-lg=""
      role="button"
      title={`${text} → ${hoverText} (${href})`}
      onClick={handleClick}
      {...props}
    >
      {/* Crisp pill curve track + continuous looping line */}
      <svg className="ihb-border-svg" aria-hidden="true">
        <defs>
          <linearGradient id="ihb-loop-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--pal-flower, #7C3AED)" />
            <stop offset="50%" stopColor="var(--pal-stem, #059669)" />
            <stop offset="100%" stopColor="var(--pal-flower, #2563EB)" />
          </linearGradient>
        </defs>
        <rect className="ihb-border-track" x="1" y="1" rx="18" ry="18" />
        <rect className="ihb-border-line" x="1" y="1" rx="18" ry="18" pathLength="100" />
      </svg>

      {/* Background expanding white circle ripple */}
      <span className="ihb-bg-circle" aria-hidden="true" />

      {/* The white dot that morphs and animates into the arrow on hover */}
      <span className="ihb-dot-arrow-wrapper" aria-hidden="true">
        <svg
          className="ihb-arrow-svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <line x1="5" y1="12" x2="19" y2="12" />
          <polyline points="12 5 19 12 12 19" />
        </svg>
      </span>

      {/* Default content (before hover: "Bugs") */}
      <span className="ihb-content-default">
        <span>{text}</span>
      </span>

      {/* Hover content (on hover: "AamirJamadar") */}
      <span className="ihb-content-hover" aria-hidden="true">
        <span>{hoverText}</span>
      </span>
    </a>
  );
}

export default InteractiveHoverButton;
