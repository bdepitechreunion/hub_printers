import { Icon } from './Icon.jsx';

export function EmptyState({ icon, text, children }) {
  return (
    <div className="empty">
      {icon && <span className="empty__icon"><Icon name={icon} size={18} /></span>}
      <span>{text}</span>
      {children}
    </div>
  );
}
