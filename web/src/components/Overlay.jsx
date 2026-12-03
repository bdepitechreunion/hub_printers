import React from 'react';
import { IconButton } from './Button.jsx';

/**
 * Fenêtre superposée commune.
 * - variant "dialog" : centrée sur desktop ;
 * - variant "drawer" : tiroir à droite sur desktop ;
 * - sur mobile, les deux deviennent une feuille qui monte du bas.
 */
export function Overlay({
  onClose, variant = 'dialog', width, title, subtitle, icon, headerExtra, footer, children,
  labelledBy, zIndex, bodyClassName = '', hideHeader = false,
}) {
  const titleId = React.useId();

  React.useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return (
    <div className={`overlay overlay--${variant}`} onClick={onClose} style={zIndex ? { zIndex } : undefined}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy || titleId}
        onClick={(e) => e.stopPropagation()}
        style={width ? { '--sheet-w': `${width}px` } : undefined}
      >
        <div className="sheet__grabber" aria-hidden="true" />
        {!hideHeader && (
          <div className="sheet__head">
            {icon}
            <div style={{ flex: 1, minWidth: 0 }}>
              <h2 id={titleId} className="sheet__title">{title}</h2>
              {subtitle && <div className="sheet__subtitle">{subtitle}</div>}
            </div>
            {headerExtra}
            <IconButton icon="close" label="Fermer" onClick={onClose} />
          </div>
        )}
        <div className={`sheet__body ${bodyClassName}`}>{children}</div>
        {footer && <div className="sheet__foot">{footer}</div>}
      </div>
    </div>
  );
}

/** Titre de section (petites capitales) avec compteur et action optionnels. */
export function SectionHead({ title, count, action }) {
  return (
    <div className="section-head">
      <span className="eyebrow">
        {title}
        {count != null && <span className="count tnum">{count}</span>}
      </span>
      {action}
    </div>
  );
}
