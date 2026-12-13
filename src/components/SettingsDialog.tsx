import { useEffect, useRef } from 'react';

export type ColorSchemePref = 'system' | 'light' | 'dark';

interface SettingsDialogProps {
  open: boolean;
  themePref: ColorSchemePref;
  systemScheme: 'light' | 'dark';
  onChangeTheme: (pref: ColorSchemePref) => void;
  onClose: () => void;
}

export function SettingsDialog({
  open,
  themePref,
  systemScheme,
  onChangeTheme,
  onClose,
}: SettingsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="settings-dialog"
      aria-labelledby="settings-dialog-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
    >
      <div className="dialog-header">
        <h2 id="settings-dialog-title">Session preferences</h2>
        <form method="dialog">
          <button type="submit" className="dialog-close" aria-label="Close settings">
            Close
          </button>
        </form>
      </div>

      <div className="dialog-body">
        <fieldset className="theme-fieldset">
          <legend>Appearance</legend>
          <div className="theme-options">
            <label htmlFor="theme-system" className="radio-label">
              <input
                id="theme-system"
                type="radio"
                name="color-scheme-pref"
                value="system"
                checked={themePref === 'system'}
                onChange={() => onChangeTheme('system')}
              />
              <span>
                System (Currently {systemScheme})
              </span>
            </label>
            <label htmlFor="theme-light" className="radio-label">
              <input
                id="theme-light"
                type="radio"
                name="color-scheme-pref"
                value="light"
                checked={themePref === 'light'}
                onChange={() => onChangeTheme('light')}
              />
              <span>Light</span>
            </label>
            <label htmlFor="theme-dark" className="radio-label">
              <input
                id="theme-dark"
                type="radio"
                name="color-scheme-pref"
                value="dark"
                checked={themePref === 'dark'}
                onChange={() => onChangeTheme('dark')}
              />
              <span>Dark</span>
            </label>
          </div>
        </fieldset>

        <section className="guide-section" aria-labelledby="how-it-works-heading">
          <h3 id="how-it-works-heading">How groove catching works</h3>
          <p>
            Select Listen and join, then strum steady quarter notes on your guitar.
            After four consistent beats, GrooveCatch locks onto your tempo and drops in on
            drums or cajón. Use Follow loudness to let your strumming intensity shape
            kit dynamics in real time.
          </p>
        </section>

        <section className="guide-section" aria-labelledby="shortcuts-heading">
          <h3 id="shortcuts-heading">Keyboard shortcuts</h3>
          <dl className="shortcut-list">
            <div>
              <dt><kbd>Space</kbd></dt>
              <dd>Start or stop jamming</dd>
            </div>
            <div>
              <dt><kbd>T</kbd></dt>
              <dd>Tap tempo or test strum</dd>
            </div>
            <div>
              <dt><kbd>M</kbd></dt>
              <dd>Listen with microphone</dd>
            </div>
          </dl>
        </section>
      </div>
    </dialog>
  );
}
