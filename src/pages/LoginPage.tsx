import React, { useState } from 'react';
import { BrandLogo } from '../components/BrandLogo';
import { useApp } from '../context/AppContext';

export const LoginPage: React.FC = () => {
  const { login, updateCabinet, updateProfile } = useApp();
  const [email, setEmail] = useState('moussa.diallo@teranga-assur.sn');
  const [password, setPassword] = useState('Teranga2026!');
  const [showPassword, setShowPassword] = useState(false);

  const [modalMode, setModalMode] = useState<'forgot' | 'register' | null>(null);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);

  const [regCabinet, setRegCabinet] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    login();
  };

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    setResetSent(true);
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    const parts = regName.trim().split(/\s+/);
    const firstName = parts[0] || 'Moussa';
    const lastName = parts.slice(1).join(' ') || 'Diallo';
    if (regCabinet.trim()) {
      updateCabinet({
        name: regCabinet.trim(),
        shortName: regCabinet.trim(),
        address: '42 Avenue Léopold Sédar Senghor, Plateau',
        city: 'Dakar',
        phone: '+221 33 821 44 10',
        email: regEmail.trim() || 'contact@teranga-assurances.sn',
      });
    }
    updateProfile({
      firstName,
      lastName,
      roleLabel: 'Courtier',
      email: regEmail.trim() || 'm.diallo@teranga-assurances.sn',
      phone: '+221 77 458 12 90',
    });
    setModalMode(null);
    login();
  };

  return (
    <div className="min-h-screen flex flex-col justify-between px-gutter-md py-gutter-xl sm:px-gutter-lg bg-light-surface">
      {/* Top Brand Header */}
      <header className="w-full max-w-5xl mx-auto flex items-center justify-between">
        <div className="inline-flex items-center gap-gutter-sm">
          <BrandLogo size="md" />
          <span className="font-headline text-headline-md text-light-primary">AssurFlow</span>
        </div>
        <span className="hidden sm:inline-flex items-center gap-gutter-xs font-body text-body-sm text-light-on-surface-variant">
          <span
            className="material-symbols-outlined text-[16px] text-light-secondary"
            aria-hidden="true"
          >
            verified_user
          </span>
          Espace sécurisé · Dakar, Sénégal
        </span>
      </header>

      {/* Centered Auth Card */}
      <main className="w-full max-w-[440px] mx-auto my-gutter-xl">
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs text-center">
            <div className="mx-auto mb-2">
              <BrandLogo size="lg" />
            </div>
            <h1 className="font-headline text-headline-lg text-light-on-surface text-balance">
              Bienvenue sur AssurFlow
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              Gérez votre activité d&apos;assurance en toute simplicité
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
            {/* Email Field */}
            <label className="flex flex-col gap-gutter-xs w-full">
              <span className="font-label text-label-md text-light-on-surface">
                Adresse e-mail
              </span>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined text-[18px] text-light-outline absolute left-3 pointer-events-none"
                  aria-hidden="true"
                >
                  mail
                </span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  inputMode="email"
                  placeholder="moussa.diallo@teranga-assur.sn"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-3 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors"
                />
              </div>
            </label>

            {/* Password Field */}
            <div className="flex flex-col gap-gutter-xs w-full">
              <div className="flex items-center justify-between gap-gutter-sm">
                <label
                  htmlFor="password-input"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Mot de passe
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetEmail(email);
                    setResetSent(false);
                    setModalMode('forgot');
                  }}
                  className="font-label text-label-md text-light-secondary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary rounded"
                >
                  Mot de passe oublié ?
                </button>
              </div>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined text-[18px] text-light-outline absolute left-3 pointer-events-none"
                  aria-hidden="true"
                >
                  lock
                </span>
                <input
                  id="password-input"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 bg-light-surface-container-lowest border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={
                    showPassword
                      ? 'Masquer le mot de passe'
                      : 'Afficher le mot de passe'
                  }
                  className="absolute right-2.5 inline-flex items-center justify-center w-8 h-8 rounded text-light-outline hover:text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              className="w-full mt-2 inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-3 bg-light-primary text-light-on-primary rounded font-label text-label-lg transition-colors hover:bg-brand-navy/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2"
            >
              <span>Se connecter</span>
            </button>
          </form>

          <div className="pt-gutter-md border-t border-light-outline-variant text-center">
            <p className="font-body text-body-md text-light-on-surface-variant">
              Nouveau cabinet ou courtier ?{' '}
              <button
                type="button"
                onClick={() => setModalMode('register')}
                className="font-label text-label-lg text-light-primary hover:underline ml-1"
              >
                Créer un compte
              </button>
            </p>
          </div>
        </article>
      </main>

      {/* Footer Slogan */}
      <footer className="w-full max-w-5xl mx-auto text-center">
        <p className="font-body text-body-sm text-light-on-surface-variant">
          AssurFlow — Le système de gestion intelligent des courtiers et agences d&apos;assurance en Afrique francophone.
        </p>
      </footer>

      {/* Forgot Password Modal */}
      {modalMode === 'forgot' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Réinitialisation du mot de passe
              </h2>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <form onSubmit={handleResetPassword} className="p-gutter-lg flex flex-col gap-gutter-md">
              {resetSent ? (
                <div className="p-3 rounded border border-success bg-success-container text-on-success-container font-body text-body-md">
                  Un lien de réinitialisation a été envoyé à <strong>{resetEmail}</strong>.
                </div>
              ) : (
                <>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Saisissez votre adresse e-mail professionnelle pour recevoir un lien de réinitialisation.
                  </p>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-light-on-surface">
                      Adresse e-mail
                    </span>
                    <input
                      type="email"
                      required
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                    />
                  </label>
                </>
              )}
              <div className="flex justify-end gap-gutter-sm pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface"
                >
                  Fermer
                </button>
                {!resetSent && (
                  <button
                    type="submit"
                    className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg"
                  >
                    Envoyer le lien
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Register Modal */}
      {modalMode === 'register' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Créer un espace cabinet
              </h2>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <form onSubmit={handleRegister} className="p-gutter-lg flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Nom du cabinet *
                </span>
                <input
                  type="text"
                  required
                  placeholder="Ex. Cabinet Teranga Assurances"
                  value={regCabinet}
                  onChange={(e) => setRegCabinet(e.target.value)}
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  Nom complet du courtier *
                </span>
                <input
                  type="text"
                  required
                  placeholder="Ex. Moussa Diallo"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">
                  E-mail professionnel *
                </span>
                <input
                  type="email"
                  required
                  placeholder="courtier@cabinet.sn"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  className="px-3 py-2 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface"
                />
              </label>
              <div className="flex justify-end gap-gutter-sm pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg"
                >
                  Ouvrir mon espace
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
