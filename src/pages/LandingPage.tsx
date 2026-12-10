import React, { useRef, useState } from 'react';
import { BrandLogo } from '../components/BrandLogo';
import {
  AssurFlowPreviewFrame,
  PreviewTabId,
} from '../components/LandingScreenPreviews';
import { useApp } from '../context/AppContext';

interface DemoRequestPayload {
  fullName: string;
  companyName: string;
  email: string;
  phone: string;
  role: string;
  message: string;
}

const PROBLEMS_LIST = [
  {
    number: '01',
    problem: 'Informations clients dispersées',
    solution:
      'Regroupez les fiches particuliers et entreprises, coordonnées et historiques dans un répertoire unique.',
  },
  {
    number: '02',
    problem: 'Difficulté à suivre les contrats et leurs échéances',
    solution:
      'Repérez rapidement les contrats arrivant à expiration et préparez vos relances avant l’échéance.',
  },
  {
    number: '03',
    problem: 'Suivi des dossiers de sinistres complexe',
    solution:
      'Suivez chaque sinistre étape par étape : statut d’instruction, pièces attendues et relances compagnies.',
  },
  {
    number: '04',
    problem: 'Documents difficiles à retrouver',
    solution:
      'Classez vos contrats, attestations, constats et factures par assuré et par dossier.',
  },
  {
    number: '05',
    problem: 'Manque de visibilité sur les opérations financières',
    solution:
      'Visualisez les montants de primes en FCFA et vos principaux indicateurs d’activité depuis un tableau de bord clair.',
  },
  {
    number: '06',
    problem: 'Suivi des comptes courants avec les compagnies parfois fastidieux',
    solution:
      'Tenez vos comptes courants par compagnie selon le modèle à 10 rubriques (mensuel, trimestriel et annuel) et exportez vos états Excel.',
  },
];

const FEATURE_MODULES = [
  {
    code: 'A',
    title: 'Gestion des clients',
    icon: 'group',
    description:
      'Centralisation des informations et historique des assurés, qu’il s’agisse de particuliers ou d’entreprises.',
    wide: false,
  },
  {
    code: 'B',
    title: 'Gestion des contrats',
    icon: 'description',
    description:
      'Enregistrement, consultation et suivi des contrats par compagnie, branche et montant de prime en FCFA.',
    wide: false,
  },
  {
    code: 'C',
    title: 'Gestion des échéances',
    icon: 'event_upcoming',
    description:
      'Identification des échéances proches à 30, 15 et 7 jours et préparation des relances WhatsApp.',
    wide: false,
  },
  {
    code: 'D',
    title: 'Gestion des sinistres',
    icon: 'report_problem',
    description:
      'Déclaration, suivi des statuts, pièces justificatives attendues et journal des échanges avec l’assureur.',
    wide: false,
  },
  {
    code: 'E',
    title: 'Comptes courants (Modèle 10 rubriques)',
    icon: 'account_balance_wallet',
    description:
      'Suivi flexible des opérations entre le cabinet et chaque compagnie d’assurance : tenue mensuelle, trimestrielle ou annuelle, alimentation depuis les contrats ou saisie manuelle libre des émissions comptant et mouvements des fonds, calcul automatique du solde et export Excel.',
    wide: true,
  },
  {
    code: 'F',
    title: 'Gestion documentaire',
    icon: 'folder_open',
    description:
      'Centralisation et organisation des documents clients, attestations, constats, contrats et pièces de sinistres.',
    wide: false,
  },
  {
    code: 'G',
    title: 'Rapports et statistiques',
    icon: 'bar_chart',
    description:
      'Visualisation des indicateurs de l’activité : portefeuille, primes par compagnie et évolution des dossiers.',
    wide: false,
  },
];

const PREVIEW_TABS: { id: PreviewTabId; label: string }[] = [
  { id: 'dashboard', label: 'Tableau de bord' },
  { id: 'clients', label: 'Gestion des clients' },
  { id: 'contracts', label: 'Gestion des contrats' },
  { id: 'claims', label: 'Gestion des sinistres' },
  { id: 'current-accounts', label: 'Comptes courants' },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Centralisez vos informations.',
    description:
      'Retrouvez vos informations clients, contrats et documents dans un espace organisé.',
  },
  {
    step: '02',
    title: 'Suivez vos opérations.',
    description:
      'Suivez les échéances, les dossiers de sinistres et les comptes courants.',
  },
  {
    step: '03',
    title: 'Pilotez votre activité.',
    description:
      'Consultez vos tableaux de bord et vos rapports pour avoir une meilleure visibilité sur votre cabinet.',
  },
];

const TARGET_AUDIENCES = [
  {
    title: 'Courtier indépendant',
    icon: 'person',
    description:
      'Disposez d’un outil structuré pour suivre chaque assuré, préparer vos relances à temps et garder la maîtrise de vos dossiers sans dispersion.',
  },
  {
    title: 'Cabinet de courtage',
    icon: 'apartment',
    description:
      'Partagez un référentiel commun entre collaborateurs pour l’enregistrement des contrats, le suivi des sinistres et la tenue des comptes courants compagnies.',
  },
  {
    title: 'Agence d’assurance',
    icon: 'business_center',
    description:
      'Organisez les opérations quotidiennes de l’agence, centralisez les pièces justificatives et suivez vos indicateurs d’activité dans un cadre clair.',
  },
];

export const LandingPage: React.FC = () => {
  const { navigate } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activePreview, setActivePreview] = useState<PreviewTabId>('dashboard');
  const [legalModal, setLegalModal] = useState<'legal' | 'privacy' | null>(null);

  // Demo / Contact form state
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('Courtier');
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedRequest, setSubmittedRequest] = useState<DemoRequestPayload | null>(
    null
  );

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const messageInputRef = useRef<HTMLTextAreaElement | null>(null);

  const scrollToSection = (sectionId: string, focusField?: 'name' | 'message') => {
    setMobileMenuOpen(false);
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (focusField === 'name') {
      window.setTimeout(() => nameInputRef.current?.focus(), 350);
    } else if (focusField === 'message') {
      window.setTimeout(() => messageInputRef.current?.focus(), 350);
    }
  };

  const handleSubmitDemo = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = fullName.trim();
    const cleanCompany = companyName.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();

    if (!cleanName || !cleanCompany || !cleanEmail || !cleanPhone) {
      setFormError('Veuillez renseigner tous les champs obligatoires.');
      return;
    }

    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);
    if (!emailValid) {
      setFormError('Veuillez saisir une adresse e-mail valide.');
      return;
    }

    const digitsOnly = cleanPhone.replace(/\D/g, '');
    if (digitsOnly.length < 7) {
      setFormError('Veuillez saisir un numéro de téléphone ou WhatsApp valide.');
      return;
    }

    setFormError(null);
    setSubmittedRequest({
      fullName: cleanName,
      companyName: cleanCompany,
      email: cleanEmail,
      phone: cleanPhone,
      role,
      message: message.trim(),
    });
  };

  return (
    <div id="accueil" className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      {/* Sticky Navigation Bar — Clean 3-Zone Header */}
      <header className="sticky top-0 z-40 h-16 bg-light-surface-container-lowest/95 backdrop-blur border-b border-light-outline-variant">
        <div className="w-full max-w-[1280px] mx-auto h-full px-gutter-md lg:px-gutter-lg flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => scrollToSection('accueil')}
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded"
          >
            <BrandLogo size="md" />
            <span className="font-headline text-title-lg text-light-primary font-bold tracking-tight">
              AssurFlow
            </span>
          </button>

          {/* Zone 2: Primary Text Links */}
          <nav
            aria-label="Navigation du site"
            className="hidden lg:flex items-center gap-6"
          >
            <button
              type="button"
              onClick={() => scrollToSection('accueil')}
              className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Accueil
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('fonctionnalites')}
              className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Fonctionnalités
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('avantages')}
              className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Avantages
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('a-propos')}
              className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              À propos
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('contact')}
              className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Contact
            </button>
          </nav>

          {/* Zone 3: Actions */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('login')}
              className="hidden sm:inline-flex items-center justify-center px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg transition-colors whitespace-nowrap shrink-0"
            >
              Se connecter
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('demo-contact', 'name')}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-brand-navy/90 font-label text-label-lg transition-colors whitespace-nowrap shrink-0"
            >
              Demander une démonstration
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low"
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                {mobileMenuOpen ? 'close' : 'menu'}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md py-gutter-md shadow-md">
            <nav aria-label="Navigation mobile" className="flex flex-col gap-1">
              {[
                { id: 'accueil', label: 'Accueil' },
                { id: 'fonctionnalites', label: 'Fonctionnalités' },
                { id: 'avantages', label: 'Avantages' },
                { id: 'a-propos', label: 'À propos' },
                { id: 'contact', label: 'Contact' },
              ].map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => scrollToSection(link.id)}
                  className="w-full min-h-11 px-3 py-2 text-left rounded font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
                >
                  {link.label}
                </button>
              ))}
            </nav>
            <div className="mt-3 pt-3 border-t border-light-outline-variant flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('login');
                }}
                className="w-full min-h-11 px-4 py-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg"
              >
                Se connecter
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('demo-contact', 'name')}
                className="w-full min-h-11 px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg"
              >
                Demander une démonstration
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* SECTION 4: HERO */}
        <section className="bg-light-surface-container-lowest border-b border-light-outline-variant">
          <div className="w-full max-w-[1280px] mx-auto px-gutter-md lg:px-gutter-lg py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Hero Copy */}
            <div className="lg:col-span-5 flex flex-col gap-5">
              <p className="font-label text-label-md text-light-secondary">
                Dakar, Sénégal · SaaS B2B pour l&apos;intermédiation en assurance
              </p>

              <h1 className="font-headline text-[32px] sm:text-[40px] lg:text-[42px] leading-[1.15] font-bold tracking-tight text-light-primary text-balance">
                Gérez votre cabinet d&apos;assurance avec plus de simplicité.
              </h1>

              <p className="font-body text-body-lg text-light-on-surface-variant leading-relaxed">
                AssurFlow centralise vos clients, contrats, échéances, sinistres et comptes
                courants dans une seule plateforme pour vous aider à mieux organiser votre
                activité.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => scrollToSection('demo-contact', 'name')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-light-primary text-light-on-primary hover:bg-brand-navy/90 font-label text-label-lg transition-colors whitespace-nowrap"
                >
                  <span>Demander une démonstration</span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('fonctionnalites')}
                  className="inline-flex items-center justify-center px-5 py-3 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg transition-colors whitespace-nowrap"
                >
                  Découvrir les fonctionnalités
                </button>
              </div>

              <div className="pt-4 border-t border-light-outline-variant flex flex-wrap items-center gap-x-4 gap-y-1 font-body text-body-sm text-light-on-surface-variant">
                <span>Courtiers indépendants</span>
                <span aria-hidden="true">·</span>
                <span>Cabinets de courtage</span>
                <span aria-hidden="true">·</span>
                <span>Agences d&apos;assurance</span>
                <span aria-hidden="true">·</span>
                <span>Conforme Code CIMA Art. 559</span>
              </div>
            </div>

            {/* Hero Right: Faithful Representation of AssurFlow Dashboard */}
            <div className="lg:col-span-7">
              <AssurFlowPreviewFrame activeTab="dashboard" compact />
            </div>
          </div>
        </section>

        {/* SECTION 5: PROBLÈMES RENCONTRÉS */}
        <section id="avantages" className="py-16 lg:py-20 bg-light-surface">
          <div className="w-full max-w-[1280px] mx-auto px-gutter-md lg:px-gutter-lg flex flex-col gap-10">
            <div className="max-w-2xl flex flex-col gap-3">
              <p className="font-label text-label-md text-light-secondary">
                Organisation au quotidien
              </p>
              <h2 className="font-headline text-[28px] sm:text-[34px] leading-[1.2] font-bold text-light-on-surface text-balance">
                Simplifiez la gestion quotidienne de votre activité d&apos;assurance.
              </h2>
              <p className="font-body text-body-lg text-light-on-surface-variant">
                Selon leur taille et leurs outils, les cabinets et agences peuvent être
                confrontés à des tâches manuelles répétitives. AssurFlow offre un cadre
                structuré pour organiser l&apos;ensemble de ces opérations.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
              {PROBLEMS_LIST.map((item) => (
                <article
                  key={item.number}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-4"
                >
                  <div className="flex flex-col gap-2">
                    <span className="font-mono text-mono-md text-light-secondary tabular-nums">
                      {item.number}
                    </span>
                    <h3 className="font-headline text-title-md text-light-on-surface">
                      {item.problem}
                    </h3>
                  </div>
                  <p className="font-body text-body-md text-light-on-surface-variant pt-3 border-t border-light-outline-variant">
                    {item.solution}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 6: FONCTIONNALITÉS */}
        <section
          id="fonctionnalites"
          className="py-16 lg:py-20 bg-light-surface-container-lowest border-y border-light-outline-variant"
        >
          <div className="w-full max-w-[1280px] mx-auto px-gutter-md lg:px-gutter-lg flex flex-col gap-10">
            <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
              <div className="max-w-2xl flex flex-col gap-3">
                <p className="font-label text-label-md text-light-secondary">
                  Modules du logiciel
                </p>
                <h2 className="font-headline text-[28px] sm:text-[34px] leading-[1.2] font-bold text-light-on-surface text-balance">
                  Tous vos outils de gestion dans un seul espace.
                </h2>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant max-w-md">
                Chaque module est relié aux autres pour éviter les ressaisies entre vos
                assurés, polices, sinistres et comptes compagnies.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
              {FEATURE_MODULES.map((mod) => (
                <article
                  key={mod.code}
                  className={`rounded-md border p-gutter-lg flex flex-col gap-4 ${
                    mod.wide
                      ? 'md:col-span-2 bg-light-surface-container-low border-light-primary/25'
                      : 'bg-light-surface border-light-outline-variant'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center justify-center w-10 h-10 rounded bg-light-primary text-light-on-primary shrink-0">
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                        {mod.icon}
                      </span>
                    </span>
                    <span className="font-mono text-mono-md text-light-on-surface-variant">
                      Module {mod.code}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <h3 className="font-headline text-title-lg text-light-on-surface">
                      {mod.title}
                    </h3>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      {mod.description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 7: APERÇU DU LOGICIEL */}
        <section id="apercu" className="py-16 lg:py-20 bg-light-surface">
          <div className="w-full max-w-[1280px] mx-auto px-gutter-md lg:px-gutter-lg flex flex-col gap-8">
            <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
              <div className="max-w-2xl flex flex-col gap-2">
                <p className="font-label text-label-md text-light-secondary">
                  Aperçu de l&apos;interface
                </p>
                <h2 className="font-headline text-[28px] sm:text-[34px] leading-[1.2] font-bold text-light-on-surface text-balance">
                  Explorez les écrans existants d&apos;AssurFlow.
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Sélectionnez un module pour afficher un aperçu fidèle de son espace de
                  travail dans le prototype.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('login')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:bg-light-surface-container-low font-label text-label-lg transition-colors whitespace-nowrap self-start lg:self-auto"
              >
                <span>Accéder à la connexion</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  login
                </span>
              </button>
            </div>

            {/* Interactive Preview Tabs */}
            <div
              role="tablist"
              aria-label="Écrans AssurFlow"
              className="flex flex-wrap items-center gap-2 p-1.5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md self-start"
            >
              {PREVIEW_TABS.map((tab) => {
                const isActive = activePreview === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={isActive}
                    onClick={() => setActivePreview(tab.id)}
                    className={`px-3.5 py-2 rounded font-label text-label-md transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-light-primary text-light-on-primary'
                        : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <AssurFlowPreviewFrame
              activeTab={activePreview}
              onSelectTab={(tab) => setActivePreview(tab)}
            />
          </div>
        </section>

        {/* SECTION 8: COMMENT ÇA FONCTIONNE */}
        <section className="py-16 lg:py-20 bg-light-surface-container-lowest border-y border-light-outline-variant">
          <div className="w-full max-w-[1280px] mx-auto px-gutter-md lg:px-gutter-lg flex flex-col gap-10">
            <div className="max-w-2xl flex flex-col gap-2">
              <p className="font-label text-label-md text-light-secondary">
                Prise en main
              </p>
              <h2 className="font-headline text-[28px] sm:text-[34px] leading-[1.2] font-bold text-light-on-surface text-balance">
                Une meilleure organisation en trois étapes.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
              {WORKFLOW_STEPS.map((item) => (
                <article
                  key={item.step}
                  className="bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-3"
                >
                  <span className="font-headline text-[28px] font-bold text-light-secondary tabular-nums">
                    {item.step}
                  </span>
                  <h3 className="font-headline text-title-lg text-light-on-surface">
                    Étape {Number(item.step)} : {item.title}
                  </h3>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {item.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 9: PUBLIC CIBLE & POSITIONNEMENT */}
        <section id="a-propos" className="py-16 lg:py-20 bg-light-surface">
          <div className="w-full max-w-[1280px] mx-auto px-gutter-md lg:px-gutter-lg flex flex-col gap-10">
            <div className="max-w-3xl flex flex-col gap-3">
              <p className="font-label text-label-md text-light-secondary">
                À propos d&apos;AssurFlow
              </p>
              <h2 className="font-headline text-[28px] sm:text-[34px] leading-[1.2] font-bold text-light-on-surface text-balance">
                Une solution pensée pour les professionnels de l&apos;assurance.
              </h2>
              <p className="font-body text-body-lg text-light-on-surface-variant">
                Le système de gestion intelligent des courtiers et agences d&apos;assurance
                en Afrique francophone. Conçu pour répondre aux pratiques terrain des cabinets
                au Sénégal et dans l&apos;espace CIMA.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
              {TARGET_AUDIENCES.map((audience) => (
                <article
                  key={audience.title}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-3"
                >
                  <span className="inline-flex items-center justify-center w-10 h-10 rounded bg-light-surface-container-low text-light-primary">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      {audience.icon}
                    </span>
                  </span>
                  <h3 className="font-headline text-title-lg text-light-on-surface">
                    {audience.title}
                  </h3>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {audience.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 10: APPEL À L'ACTION & FORMULAIRE DE DÉMONSTRATION */}
        <section
          id="contact"
          className="py-16 lg:py-20 bg-light-primary text-light-on-primary"
        >
          <div
            id="demo-contact"
            className="w-full max-w-[1280px] mx-auto px-gutter-md lg:px-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-10 items-start"
          >
            {/* Left CTA Narrative */}
            <div className="lg:col-span-5 flex flex-col gap-5">
              <p className="font-label text-label-md text-light-secondary-container">
                Démonstration du prototype
              </p>
              <h2 className="font-headline text-[28px] sm:text-[34px] leading-[1.2] font-bold text-light-on-primary text-balance">
                Découvrez une nouvelle façon d&apos;organiser votre activité d&apos;assurance.
              </h2>
              <p className="font-body text-body-lg text-light-inverse-on-surface/90">
                Échangeons sur vos besoins et découvrons ensemble comment AssurFlow peut
                accompagner votre cabinet.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => nameInputRef.current?.focus()}
                  className="inline-flex items-center justify-center px-4 py-2.5 rounded bg-brand-teal text-white hover:bg-brand-teal/90 font-label text-label-lg transition-colors whitespace-nowrap"
                >
                  Demander une démonstration
                </button>
                <button
                  type="button"
                  onClick={() => messageInputRef.current?.focus()}
                  className="inline-flex items-center justify-center px-4 py-2.5 rounded border border-light-inverse-primary/40 text-light-on-primary hover:bg-white/10 font-label text-label-lg transition-colors whitespace-nowrap"
                >
                  Nous contacter
                </button>
              </div>

              <div className="pt-4 border-t border-white/15 flex flex-col gap-2">
                <p className="font-body text-body-sm text-light-inverse-on-surface/85">
                  Vous souhaitez parcourir directement les 18 écrans du prototype ?
                </p>
                <button
                  type="button"
                  onClick={() => navigate('login')}
                  className="inline-flex items-center gap-1.5 font-label text-label-lg text-light-secondary-container hover:underline self-start"
                >
                  <span>Ouvrir l&apos;écran de connexion</span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              </div>
            </div>

            {/* Right Demo Form */}
            <div className="lg:col-span-7 bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant rounded-md p-gutter-lg sm:p-gutter-xl">
              {submittedRequest ? (
                <div className="flex flex-col gap-4" role="status">
                  <div className="inline-flex items-center gap-2.5 text-on-success-container bg-success-container px-4 py-3 rounded">
                    <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                      check_circle
                    </span>
                    <span className="font-title text-title-md">
                      Demande de démonstration enregistrée (aperçu prototype)
                    </span>
                  </div>

                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Merci <strong>{submittedRequest.fullName}</strong>. Votre demande pour{' '}
                    <strong>{submittedRequest.companyName}</strong> ({submittedRequest.role}) a
                    bien été prise en compte dans cette démonstration locale. Aucune donnée
                    n&apos;a été transmise vers un serveur externe.
                  </p>

                  <div className="p-3.5 rounded bg-light-surface border border-light-outline-variant grid grid-cols-1 sm:grid-cols-2 gap-2 font-body text-body-sm">
                    <div>
                      <span className="text-light-on-surface-variant block">E-mail</span>
                      <span className="font-medium text-light-on-surface">
                        {submittedRequest.email}
                      </span>
                    </div>
                    <div>
                      <span className="text-light-on-surface-variant block">
                        Téléphone / WhatsApp
                      </span>
                      <span className="font-medium text-light-on-surface tabular-nums">
                        {submittedRequest.phone}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => navigate('login')}
                      className="px-4 py-2.5 rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-brand-navy/90 whitespace-nowrap"
                    >
                      Découvrir la démo de l&apos;application
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSubmittedRequest(null);
                        setFullName('');
                        setCompanyName('');
                        setEmail('');
                        setPhone('');
                        setMessage('');
                      }}
                      className="px-4 py-2.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low whitespace-nowrap"
                    >
                      Nouvelle demande
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitDemo} className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <div className="sm:col-span-2">
                    <h3 className="font-headline text-title-lg text-light-on-surface">
                      Formulaire de demande de démonstration
                    </h3>
                    <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                      Renseignez vos informations pour planifier une présentation adaptée à
                      votre structure.
                    </p>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-light-on-surface">
                      Nom complet *
                    </span>
                    <input
                      ref={nameInputRef}
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ex. Moussa Diallo"
                      className="px-3 py-2.5 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-light-on-surface">
                      Nom du cabinet ou de l&apos;agence *
                    </span>
                    <input
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Ex. Cabinet Teranga Assurances"
                      className="px-3 py-2.5 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-light-on-surface">
                      Adresse e-mail *
                    </span>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nom@cabinet.sn"
                      className="px-3 py-2.5 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-md text-light-on-surface">
                      Téléphone / WhatsApp *
                    </span>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Ex. 77 000 00 00"
                      className="px-3 py-2.5 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface tabular-nums placeholder:text-light-outline focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 sm:col-span-2">
                    <span className="font-label text-label-md text-light-on-surface">
                      Fonction *
                    </span>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="px-3 py-2.5 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                    >
                      <option value="Courtier">Courtier</option>
                      <option value="Directeur / Gérant de cabinet">
                        Directeur / Gérant de cabinet
                      </option>
                      <option value="Responsable d'agence">
                        Responsable d&apos;agence
                      </option>
                      <option value="Gestionnaire de portefeuille / sinistres">
                        Gestionnaire de portefeuille / sinistres
                      </option>
                      <option value="Comptable / Administratif">
                        Comptable / Administratif
                      </option>
                      <option value="Autre">Autre</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1.5 sm:col-span-2">
                    <span className="font-label text-label-md text-light-on-surface">
                      Message facultatif
                    </span>
                    <textarea
                      ref={messageInputRef}
                      rows={3}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Précisez vos besoins prioritaires (portefeuille clients, relances, sinistres, comptes courants CIMA...)"
                      className="px-3 py-2.5 bg-light-surface border border-light-outline-variant rounded font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:bg-light-surface-container-lowest focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                    />
                  </label>

                  {formError && (
                    <p
                      role="alert"
                      className="sm:col-span-2 px-3 py-2 rounded bg-light-error-container text-light-on-error-container font-body text-body-sm"
                    >
                      {formError}
                    </p>
                  )}

                  <div className="sm:col-span-2 flex justify-end pt-1">
                    <button
                      type="submit"
                      className="w-full sm:w-auto px-6 py-3 rounded bg-light-primary text-light-on-primary hover:bg-brand-navy/90 font-label text-label-lg transition-colors whitespace-nowrap"
                    >
                      Envoyer la demande de démonstration
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* SECTION 11: FOOTER */}
      <footer className="bg-light-surface-container-lowest border-t border-light-outline-variant">
        <div className="w-full max-w-[1280px] mx-auto px-gutter-md lg:px-gutter-lg py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="flex flex-col gap-3">
            <div className="inline-flex items-center gap-2.5">
              <BrandLogo size="sm" />
              <span className="font-headline text-title-lg text-light-primary font-bold">
                AssurFlow
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant leading-relaxed">
              Le système de gestion intelligent des courtiers et agences d&apos;assurance
              en Afrique francophone.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <h3 className="font-title text-title-sm text-light-on-surface">Navigation</h3>
            <ul className="flex flex-col gap-1.5 font-body text-body-sm text-light-on-surface-variant">
              <li>
                <button
                  type="button"
                  onClick={() => scrollToSection('accueil')}
                  className="hover:text-light-primary hover:underline"
                >
                  Accueil
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollToSection('avantages')}
                  className="hover:text-light-primary hover:underline"
                >
                  Avantages
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollToSection('a-propos')}
                  className="hover:text-light-primary hover:underline"
                >
                  À propos
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('login')}
                  className="hover:text-light-primary hover:underline"
                >
                  Se connecter
                </button>
              </li>
            </ul>
          </div>

          <div className="flex flex-col gap-2">
            <h3 className="font-title text-title-sm text-light-on-surface">
              Fonctionnalités
            </h3>
            <ul className="flex flex-col gap-1.5 font-body text-body-sm text-light-on-surface-variant">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setActivePreview('clients');
                    scrollToSection('apercu');
                  }}
                  className="hover:text-light-primary hover:underline"
                >
                  Clients &amp; Contrats
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => scrollToSection('fonctionnalites')}
                  className="hover:text-light-primary hover:underline"
                >
                  Échéances &amp; Relances WhatsApp
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setActivePreview('claims');
                    scrollToSection('apercu');
                  }}
                  className="hover:text-light-primary hover:underline"
                >
                  Sinistres &amp; Documents
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setActivePreview('current-accounts');
                    scrollToSection('apercu');
                  }}
                  className="hover:text-light-primary hover:underline"
                >
                  Comptes courants (Art. 559 CIMA)
                </button>
              </li>
            </ul>
          </div>

          <div className="flex flex-col gap-2">
            <h3 className="font-title text-title-sm text-light-on-surface">
              Contact &amp; Informations
            </h3>
            <ul className="flex flex-col gap-1.5 font-body text-body-sm text-light-on-surface-variant">
              <li>
                <button
                  type="button"
                  onClick={() => scrollToSection('demo-contact', 'name')}
                  className="hover:text-light-primary hover:underline"
                >
                  Contact &amp; Demande de démo
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalModal('legal')}
                  className="hover:text-light-primary hover:underline"
                >
                  Mentions légales
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalModal('privacy')}
                  className="hover:text-light-primary hover:underline"
                >
                  Politique de confidentialité
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-light-outline-variant">
          <div className="w-full max-w-[1280px] mx-auto px-gutter-md lg:px-gutter-lg py-4 flex flex-col sm:flex-row items-center justify-between gap-2 font-body text-body-sm text-light-on-surface-variant">
            <p>© 2026 AssurFlow. Tous droits réservés.</p>
            <p>Dakar, Sénégal</p>
          </div>
        </div>
      </footer>

      {/* Legal / Privacy Notice Modal (Page à préparer) */}
      {legalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 p-gutter-md">
          <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between">
              <h3 className="font-headline text-title-lg text-light-on-surface">
                {legalModal === 'legal'
                  ? 'Mentions légales'
                  : 'Politique de confidentialité'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="Fermer"
                className="inline-flex items-center justify-center w-8 h-8 rounded text-light-on-surface-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <div className="p-gutter-lg flex flex-col gap-4">
              <p className="font-body text-body-md text-light-on-surface-variant">
                Cette page est en cours de préparation dans le cadre du prototype
                AssurFlow. Les informations réglementaires et légales définitives seront
                publiées lors de la mise en production.
              </p>
              <div className="flex justify-end pt-2 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setLegalModal(null)}
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
