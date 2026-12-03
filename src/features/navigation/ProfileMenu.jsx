import { useEffect, useRef, useState } from 'react';
import { currentUser, signOut } from '../../app/auth.js';
import { navigate, ROUTES } from '../../app/router.js';
import { Icon } from '../../ui/icons.jsx';

const initials = (name) =>
  name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

const timeFmt = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});

/**
 * Header profile button: opens a popover with the account details and Sign out.
 */
export function ProfileMenu() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const user = currentUser();

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDoc);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDoc);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  if (!user) return null;

  return (
    <div className="profile" ref={rootRef}>
      <button
        type="button"
        className={`profile-btn ${open ? 'on' : ''}`}
        aria-label="Account"
        aria-haspopup="dialog"
        aria-expanded={open}
        title={`${user.name} · ${user.email}`}
        onClick={() => setOpen((v) => !v)}
      >
        {initials(user.name)}
      </button>

      {open ? (
        <div className="profile-pop" role="dialog" aria-label="Account details">
          <div className="profile-head">
            <span className="profile-avatar" aria-hidden="true">
              {initials(user.name)}
            </span>
            <div className="profile-id">
              <b>{user.name}</b>
              <span>{user.email}</span>
            </div>
          </div>

          <dl className="profile-rows">
            <dt>Role</dt>
            <dd>{user.role}</dd>
            <dt>Organisation</dt>
            <dd>{user.organisation}</dd>
            <dt>Signed in</dt>
            <dd>{user.signedInAt ? timeFmt.format(user.signedInAt) : '—'}</dd>
          </dl>

          <button
            type="button"
            className="profile-out"
            onClick={() => {
              setOpen(false);
              signOut();
              navigate(ROUTES.login);
            }}
          >
            <Icon name="logout" />
            Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}
