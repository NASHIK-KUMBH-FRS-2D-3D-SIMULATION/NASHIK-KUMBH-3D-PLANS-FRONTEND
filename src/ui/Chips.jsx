/**
 * Scrollable horizontal chip bar for region selection.
 * @param {{
 *   items: Array<{ id: string, label: string, color?: string, count?: number }>,
 *   activeId: string | null,
 *   onSelect: (id: string) => void,
 * }} props
 */
export function Chips({ items, activeId, onSelect }) {
  return (
    <div className="chips" role="list" aria-label="Station regions">
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            className={isActive ? 'chip on' : 'chip'}
            title={`Focus ${item.label}`}
            onClick={() => onSelect(item.id)}
          >
            {item.color ? <i style={{ background: item.color }} aria-hidden="true" /> : null}
            <span>{item.label}</span>
            {typeof item.count === 'number' ? <b>{item.count}</b> : null}
          </button>
        );
      })}
    </div>
  );
}
