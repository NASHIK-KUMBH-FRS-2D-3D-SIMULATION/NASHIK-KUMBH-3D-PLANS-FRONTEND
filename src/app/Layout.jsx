/**
 * Three-part shell layout: top header, flexible main canvas area, optional bottom footer.
 * @param {{
 *   header: import('react').ReactNode,
 *   children: import('react').ReactNode,
 *   footer?: import('react').ReactNode,
 * }} props
 */
export function Layout({ header, children, footer }) {
  return (
    <div className="app-shell">
      <header className="app-header">{header}</header>
      <main className="app-main">{children}</main>
      {footer ? <footer className="app-footer">{footer}</footer> : null}
    </div>
  );
}
