import { Icon } from './Icon.jsx';

const ICON_SIZE = { sm: 14, md: 15, lg: 17 };

/**
 * Bouton du design system.
 * variant : primary | ink | secondary | soft | ghost | danger | success | warning
 * size : sm | md | lg
 */
export function Btn({
  variant = 'primary', size = 'md', children, icon, iconRight, onClick, disabled, style, full,
  className = '', type = 'button', title, ...rest
}) {
  const cls = [
    'btn', `btn--${variant}`, size !== 'md' && `btn--${size}`, full && 'btn--full',
    !children && icon && 'btn--icon', className,
  ].filter(Boolean).join(' ');
  return (
    <button type={type} className={cls} onClick={onClick} disabled={disabled} style={style} title={title} {...rest}>
      {icon && <Icon name={icon} size={ICON_SIZE[size]} />}
      {children}
      {iconRight && <Icon name={iconRight} size={ICON_SIZE[size]} />}
    </button>
  );
}

/** Bouton icône seul (fermer, supprimer…) - toujours avec un libellé accessible. */
export function IconButton({ icon, label, onClick, size = 'md', tone, className = '', iconSize, ...rest }) {
  const cls = ['icon-btn', size === 'sm' && 'icon-btn--sm', tone && `icon-btn--${tone}`, className].filter(Boolean).join(' ');
  return (
    <button type="button" className={cls} onClick={onClick} aria-label={label} title={label} {...rest}>
      <Icon name={icon} size={iconSize ?? (size === 'sm' ? 13 : 16)} />
    </button>
  );
}
