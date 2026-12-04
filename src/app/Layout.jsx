/**
 * Shell layout: top header, flexible main canvas area, optional station line, optional footer.
 * @param {{
 *   header: import('react').ReactNode,
 *   children: import('react').ReactNode,
 *   line?: import('react').ReactNode,
 *   footer?: import('react').ReactNode,
 * }} props
 */
export function Layout({ header, children, line, footer }) {
  return (
    <div className={`app-shell${line ? ' has-line' : ''}`}>
      <header className="app-header">{header}</header>
      <main className="app-main">{children}</main>
      {line}
      {footer ? <footer className="app-footer">{footer}</footer> : null}
    </div>
  );
}
