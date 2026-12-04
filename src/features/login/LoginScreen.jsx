import { useState } from 'react';
import { signIn } from '../../app/auth.js';
import { navigate } from '../../app/router.js';
import { lastView, STATION_ID, stationPath } from '../../data/station.js';
import { BRAND } from '../../resources/brand.js';
import { snrXLlogo } from '../../resources/images.js';
import { Icon } from '../../ui/icons.jsx';
import { LoginArt } from './LoginArt.jsx';

/**
 * Sign-in screen shown at "/". A successful sign-in opens the station and view used last in this
 * browser (Nasik Road, 2D the first time); the station is switched inside the app.
 */
export function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');

  const submit = (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    if (signIn(email, password)) {
      setError('');
      navigate(stationPath(STATION_ID, lastView()));
    } else {
      setError('Email or password is incorrect.');
    }
  };

  return (
    <main className="login">
      <LoginArt />
      <div className="login-side">
        <form className="login-card" onSubmit={submit} noValidate aria-label="Sign in">
          <img className="login-logo" src={snrXLlogo} alt={BRAND.company} height={56} />
          <h1>Welcome back</h1>
          <p className="login-sub">Sign in to open the station plans</p>

          <label className="login-field">
            <span>Email</span>
            <input
              type="email"
              name="email"
              autoComplete="username"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!error}
              autoFocus
            />
          </label>

          <label className="login-field">
            <span>Password</span>
            <span className="login-pw">
              <input
                type={show ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={!!error}
              />
              <button
                type="button"
                className="login-eye"
                aria-label={show ? 'Hide password' : 'Show password'}
                title={show ? 'Hide password' : 'Show password'}
                onClick={() => setShow((v) => !v)}
              >
                <Icon name="eye" />
              </button>
            </span>
          </label>

          {error ? (
            <p className="login-error" role="alert">
              {error}
            </p>
          ) : null}

          <button type="submit" className="login-submit">
            Sign in
          </button>

        </form>
      </div>
    </main>
  );
}
