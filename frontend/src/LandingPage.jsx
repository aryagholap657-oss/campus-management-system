import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, Award, Bell, BookOpen, Building2, CalendarDays,
  CheckCircle2, ClipboardCheck, Clock, Download, FileText, GraduationCap,
  LayoutDashboard, Mail, MapPin, Menu, Network, Phone, Search, ShieldCheck,
  Sparkles, UserCheck, UserRound, UsersRound, X,
} from 'lucide-react';
import {
  AnimatePresence, animate, motion, useInView, useMotionValue, useReducedMotion, useTransform,
} from 'motion/react';

const publicAssetBase = import.meta.env.BASE_URL.replace(/main\/react\/$/, '');

export function BrandMark({ className = '' }) {
  return (
    <img
      className={`campus-mark ${className}`}
      src={`${publicAssetBase}main/brand/campus-mark.svg`}
      alt=""
      aria-hidden="true"
    />
  );
}

export function BrandLogo({ className = '', light = false }) {
  return (
    <img
      className={`campus-logo-lockup ${light ? 'is-light' : ''} ${className}`}
      src={`${publicAssetBase}main/brand/${light ? 'campus-logo-light' : 'campus-logo'}.svg`}
      alt="Campus Management System — Smart Campus. Better Tomorrow."
    />
  );
}

function ScrollCounter({ target, suffix = '' }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const reduceMotion = useReducedMotion();
  const count = useMotionValue(0);
  const rounded = useTransform(count, (latest) => Math.round(latest).toLocaleString());

  useEffect(() => {
    if (!inView) return undefined;
    if (reduceMotion) {
      count.set(target);
      return undefined;
    }
    const controls = animate(count, target, { duration: 1.25, ease: [0.22, 0.72, 0.22, 1] });
    return () => controls.stop();
  }, [inView, target, reduceMotion, count]);

  return (
    <span ref={ref} className="cms-stat-number">
      <motion.span>{rounded}</motion.span>
      {suffix}
    </span>
  );
}

export default function LandingPage({ go }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(() => window.scrollY > 24);
  const [activeNav, setActiveNav] = useState('home');
  const [showcase, setShowcase] = useState('student');
  const [heroTab, setHeroTab] = useState('student');
  const [highlights, setHighlights] = useState(null);
  const [highlightsError, setHighlightsError] = useState('');
  const reduceMotion = useReducedMotion();

  const navItems = [
    ['Home', 'home'],
    ['About', 'about'],
    ['Features', 'features'],
    ['Modules', 'modules'],
    ['Events', 'events'],
    ['Contact', 'contact'],
  ];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    let observer;
    if ('IntersectionObserver' in window) {
      const sections = navItems.map(([, id]) => document.getElementById(id)).filter(Boolean);
      observer = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((entry) => entry.isIntersecting)
            .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
          if (visible) setActiveNav(visible.target.id);
        },
        { rootMargin: '-22% 0px -62% 0px', threshold: [0, 0.18, 0.45] },
      );
      sections.forEach((section) => observer.observe(section));
    }
    return () => {
      window.removeEventListener('scroll', onScroll);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/public/highlights/', { credentials: 'same-origin' })
      .then((response) => {
        if (!response.ok) throw new Error('Campus updates could not be loaded.');
        return response.json();
      })
      .then((data) => {
        if (!active) return;
        setHighlights(data);
        setHighlightsError('');
      })
      .catch(() => {
        if (active) setHighlightsError('Campus updates are temporarily unavailable. Please refresh the page.');
      });
    return () => {
      active = false;
    };
  }, []);

  const scrollToSection = (event, id) => {
    event?.preventDefault();
    setMenuOpen(false);
    setActiveNav(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  const platformFeatures = [
    {
      icon: ShieldCheck,
      title: 'Role-Separated Portals',
      text: 'Dedicated student and administrator authentication flows with isolated session permissions and hashed credentials.',
    },
    {
      icon: ClipboardCheck,
      title: 'Subject Attendance Tracking',
      text: 'Filter students by department, academic year, and division to record lecture-wise attendance in seconds.',
    },
    {
      icon: Award,
      title: 'Exam & Grading Engine',
      text: 'Publish examination timetables, enter subject marks, and compute percentages and A–F letter grades automatically.',
    },
    {
      icon: BookOpen,
      title: 'Library Circulation Control',
      text: 'Track ISBN inventory, shelf locations, available copy counts, book issuances, due dates, and return history.',
    },
    {
      icon: CalendarDays,
      title: 'Campus Event Management',
      text: 'Publish college events with deadlines and participant caps while letting students register in a single click.',
    },
    {
      icon: Bell,
      title: 'Targeted Campus Notices',
      text: 'Broadcast urgent circulars and general campus announcements with priority flags and audience targeting.',
    },
    {
      icon: Download,
      title: 'CSV & Printable Reports',
      text: 'Generate seven structured institutional reports for students, attendance, events, exams, and library loans.',
    },
    {
      icon: Search,
      title: 'Instant Search & Filtering',
      text: 'Search across PRN numbers, roll numbers, subjects, and categories with paginated real-time tables.',
    },
  ];

  const sixModules = [
    {
      num: '01',
      slug: 'students',
      previewTarget: 'student',
      icon: GraduationCap,
      title: 'Student Details',
      description: 'Centralized academic profiles linking PRN numbers, roll numbers, departments, divisions, and contact details.',
      bullets: ['Student self-service contact updates', 'Admin search by Name, Roll, or PRN', 'Unified profile detail view with attendance & grades'],
    },
    {
      num: '02',
      slug: 'attendance',
      previewTarget: 'attendance',
      icon: ClipboardCheck,
      title: 'Attendance Management',
      description: 'Lecture-by-lecture attendance tracking with automated subject-wise percentages and student history logs.',
      bullets: ['Department, Year & Division student filters', 'Duplicate-safe lecture & date marking', 'Live overall attendance ring for students'],
    },
    {
      num: '03',
      slug: 'events',
      previewTarget: 'events',
      icon: CalendarDays,
      title: 'Campus Events',
      description: 'End-to-end college event lifecycle covering workshops, fests, deadlines, participant caps, and registrations.',
      bullets: ['Real-time Upcoming / Ongoing / Completed status', 'Participant limit & deadline enforcement', 'Admin registration roster management'],
    },
    {
      num: '04',
      slug: 'exams',
      previewTarget: 'exams',
      icon: FileText,
      title: 'Exams & Results',
      description: 'Structured examination timetables, subject catalog management, marks entry, and controlled result publishing.',
      bullets: ['Draft vs Published control for schedules & marks', 'Automated percentage & A–F grade calculation', 'Semester & academic year filtering'],
    },
    {
      num: '05',
      slug: 'library',
      previewTarget: 'library',
      icon: BookOpen,
      title: 'Library Management',
      description: 'Real-time catalog inventory and loan circulation tracking copy availability, shelf numbers, and return dates.',
      bullets: ['Automatic available copy tracking on issue/return', 'Duplicate active loan prevention per student', 'Personal issued book & due date view'],
    },
    {
      num: '06',
      slug: 'notices',
      previewTarget: 'notices',
      icon: Bell,
      title: 'Notices & Announcements',
      description: 'Official digital notice board for academic advisories, exam circulars, and campus-wide announcements.',
      bullets: ['Important priority highlighting', 'Audience targeting (Everyone or Students)', 'Draft & instant publish workflow'],
    },
  ];

  const campusTools = [
    {
      icon: UserCheck,
      title: 'Student services',
      description: 'Keep student profiles and subject attendance connected, accurate, and easy to review.',
      modules: ['Student Details', 'Attendance'],
      previewTarget: 'student',
    },
    {
      icon: BookOpen,
      title: 'Academic progress',
      description: 'Bring exam schedules, published results, and library loans into one clear student view.',
      modules: ['Exams & Results', 'Library'],
      previewTarget: 'exams',
    },
    {
      icon: Building2,
      title: 'Campus life',
      description: 'Share upcoming events and official notices so students know what is happening on campus.',
      modules: ['Campus Events', 'Notices'],
      previewTarget: 'events',
    },
  ];

  const displayEvents = (highlights?.events || []).slice(0, 3);
  const displayNotices = (highlights?.notices || []).slice(0, 3);
  const hasLiveFeed = Boolean(highlights && (displayEvents.length || displayNotices.length));

  const statsItems = [
    {
      value: 6,
      suffix: '',
      label: 'Integrated Campus Modules',
      sub: 'Unified student & admin operations',
    },
    {
      value: highlights?.stats?.students ?? null,
      suffix: '',
      label: 'Registered Student Profiles',
      sub: 'Live count from campus records',
    },
    {
      value: highlights?.stats?.subjects ?? null,
      suffix: '',
      label: 'Catalogued Academic Subjects',
      sub: 'Live count from campus records',
    },
    {
      value: 7,
      suffix: '',
      label: 'Exportable CSV Reports',
      sub: 'Instant print & spreadsheet ready',
    },
  ];

  const fadeUp = reduceMotion
    ? {}
    : {
        initial: { opacity: 0, y: 22 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.15 },
        transition: { duration: 0.5, ease: 'easeOut' },
      };

  return (
    <div
      className="landing-page saas-landing cms-landing"
      style={{ '--landing-campus-image': `url("${publicAssetBase}main/images/campus-hero.jpg")` }}
    >
      {/* Sticky Navbar */}
      <header className={`cms-navbar ${scrolled ? 'is-scrolled' : ''}`}>
        <nav className="cms-nav-inner" aria-label="Main navigation">
          <a
            className="cms-brand-link"
            href="#home"
            onClick={(e) => scrollToSection(e, 'home')}
            aria-label="Campus Management System home"
          >
            <BrandLogo light={!scrolled} className="cms-brand-logo" />
          </a>

          <div className="cms-nav-links-desktop">
            {navItems.map(([label, id]) => (
              <a
                key={id}
                href={`#${id}`}
                className={activeNav === id ? 'is-active' : ''}
                onClick={(e) => scrollToSection(e, id)}
              >
                {label}
                {activeNav === id && (
                  <motion.span
                    className="cms-nav-underline"
                    layoutId="cms-nav-underline"
                    transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                  />
                )}
              </a>
            ))}
          </div>

          <div className="cms-nav-actions-desktop">
            <motion.button
              type="button"
              className="cms-btn cms-btn-nav-student"
              onClick={() => go('student/login')}
              whileHover={reduceMotion ? undefined : { y: -1 }}
              whileTap={reduceMotion ? undefined : { scale: 0.98 }}
            >
              <GraduationCap size={16} />
              Student Login
            </motion.button>
            <motion.button
              type="button"
              className="cms-btn cms-btn-nav-admin"
              onClick={() => go('admin/login')}
              whileHover={reduceMotion ? undefined : { y: -1 }}
              whileTap={reduceMotion ? undefined : { scale: 0.98 }}
            >
              <ShieldCheck size={16} />
              Admin Login
            </motion.button>
          </div>

          <button
            type="button"
            className="cms-mobile-toggle"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </nav>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              className="cms-mobile-drawer"
              initial={reduceMotion ? false : { opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? {} : { opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <div className="cms-mobile-links">
                {navItems.map(([label, id]) => (
                  <a
                    key={id}
                    href={`#${id}`}
                    className={activeNav === id ? 'is-active' : ''}
                    onClick={(e) => scrollToSection(e, id)}
                  >
                    {label}
                  </a>
                ))}
              </div>
              <div className="cms-mobile-ctas">
                <button
                  type="button"
                  className="cms-btn cms-btn-primary"
                  onClick={() => { setMenuOpen(false); go('student/login'); }}
                >
                  <GraduationCap size={16} /> Student Login
                </button>
                <button
                  type="button"
                  className="cms-btn cms-btn-outline-dark"
                  onClick={() => { setMenuOpen(false); go('admin/login'); }}
                >
                  <ShieldCheck size={16} /> Admin Login
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main>
        {/* 1. Hero Section */}
        <section className="cms-hero" id="home">
          <div className="cms-hero-bg-photo" aria-hidden="true" />
          <div className="cms-hero-gradient" aria-hidden="true" />
          <div className="cms-hero-grid-pattern" aria-hidden="true" />
          <div className="cms-hero-stars" aria-hidden="true" />
          <div className="cms-hero-orbits" aria-hidden="true" />
          <div className="cms-orb cms-orb-1" aria-hidden="true" />
          <div className="cms-orb cms-orb-2" aria-hidden="true" />
          <div className="cms-orb cms-orb-3" aria-hidden="true" />

          <div className="cms-container cms-hero-container">
            <motion.div
              className="cms-hero-copy"
              initial={reduceMotion ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
            >
              <span className="cms-eyebrow">
                <span className="cms-pulse-dot" />
                INTEGRATED COLLEGE MANAGEMENT PLATFORM
              </span>

              <h1>
                Smart Campus.
                <br />
                <em>Unified Academic Operations.</em>
              </h1>

              <p className="cms-hero-lead">
                Empower students, faculty, and campus administrators with one connected digital
                workspace for student profiles, lecture attendance, event registrations, exam
                schedules, gradebooks, library circulation, and official notices.
              </p>

              <div className="cms-hero-actions">
                <motion.button
                  type="button"
                  className="cms-btn cms-btn-primary cms-btn-lg"
                  onClick={() => go('student/login')}
                  whileHover={reduceMotion ? undefined : { y: -2 }}
                  whileTap={reduceMotion ? undefined : { scale: 0.98 }}
                >
                  <GraduationCap size={18} />
                  Student Login
                  <ArrowUpRight size={17} />
                </motion.button>
                <motion.button
                  type="button"
                  className="cms-btn cms-btn-glass cms-btn-lg"
                  onClick={() => go('admin/login')}
                  whileHover={reduceMotion ? undefined : { y: -2 }}
                  whileTap={reduceMotion ? undefined : { scale: 0.98 }}
                >
                  <ShieldCheck size={18} />
                  Admin Login
                  <ArrowUpRight size={17} />
                </motion.button>
              </div>

              <div className="cms-hero-sub-action">
                <span>New student on campus?</span>
                <button type="button" onClick={() => go('student/register')}>
                  Register your student account <ArrowRight size={14} />
                </button>
              </div>

              <div className="cms-hero-trust">
                <div><CheckCircle2 size={15} /> 6 Connected Modules</div>
                <div><CheckCircle2 size={15} /> Separate Student &amp; Admin Auth</div>
                <div><CheckCircle2 size={15} /> Real-Time MySQL Records</div>
              </div>
            </motion.div>

            <motion.div
              className="cms-hero-visual"
              initial={reduceMotion ? false : { opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.12, ease: 'easeOut' }}
            >
              <div className="cms-hero-preview-shell">
                <div className="cms-preview-topbar">
                  <div className="cms-preview-dots">
                    <span /><span /><span />
                  </div>
                  <div className="cms-preview-switcher" role="tablist" aria-label="Hero portal preview">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={heroTab === 'student'}
                      className={heroTab === 'student' ? 'is-active' : ''}
                      onClick={() => setHeroTab('student')}
                    >
                      Student Portal
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={heroTab === 'admin'}
                      className={heroTab === 'admin' ? 'is-active' : ''}
                      onClick={() => setHeroTab('admin')}
                    >
                      Admin Console
                    </button>
                  </div>
                </div>

                <ProductPreview type={heroTab} compact />
              </div>

              <motion.div
                className="cms-float-badge cms-float-top"
                animate={reduceMotion ? undefined : { y: [0, -6, 0] }}
                transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
              >
                <strong>06</strong>
                <div>
                  <b>Integrated Modules</b>
                  <small>Students · Exams · Library</small>
                </div>
              </motion.div>

              <motion.div
                className="cms-float-badge cms-float-bottom"
                animate={reduceMotion ? undefined : { y: [0, 6, 0] }}
                transition={{ duration: 6.2, repeat: Infinity, ease: 'easeInOut' }}
              >
                <span className="cms-float-icon"><ShieldCheck size={18} /></span>
                <div>
                  <b>Role-Protected Sessions</b>
                  <small>Verified Student &amp; Staff Access</small>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* 2. Animated Statistics Band */}
        <section className="cms-stats-band" aria-label="Platform statistics">
          <div className="cms-container cms-stats-grid">
            {statsItems.map((item) => (
              <div className="cms-stat-card" key={item.label}>
                {item.value == null ? (
                  <span className="cms-stat-number" aria-label="Live count unavailable">—</span>
                ) : (
                  <ScrollCounter target={item.value} suffix={item.suffix} />
                )}
                <strong>{item.label}</strong>
                <span>{item.sub}</span>
              </div>
            ))}
          </div>
        </section>

        {/* 3. College Campus Overview (#about) */}
        <section className="cms-section cms-about" id="about">
          <div className="cms-container cms-about-grid">
            <motion.div className="cms-about-media" {...fadeUp}>
              <div className="cms-about-photo-frame">
                <div
                  className="cms-about-photo-img"
                  role="img"
                  aria-label="College campus academic complex and student grounds"
                />
              </div>
              <div className="cms-about-overlay-card">
                <Building2 size={22} />
                <div>
                  <strong>Academic Year 2026–27</strong>
                  <span>Unified multi-department campus portal</span>
                </div>
              </div>
            </motion.div>

            <motion.div className="cms-about-content" {...fadeUp}>
              <span className="cms-section-kicker">CAMPUS OVERVIEW</span>
              <h2>
                Built for how real colleges <em>actually operate.</em>
              </h2>
              <p>
                Managing academic life across departments, lecture halls, examination cells, and the
                central library requires structured coordination. Our Campus Management System
                replaces fragmented spreadsheets with a unified Django and React platform backed by a
                relational MySQL database.
              </p>
              <div className="cms-about-pillars">
                <div className="cms-pillar">
                  <span className="cms-pillar-icon"><UsersRound size={18} /></span>
                  <div>
                    <h3>Department &amp; Division Structure</h3>
                    <p>Organize students by PRN, Roll Number, Department, Academic Year, and Division.</p>
                  </div>
                </div>
                <div className="cms-pillar">
                  <span className="cms-pillar-icon"><UserCheck size={18} /></span>
                  <div>
                    <h3>Transparent Student Self-Service</h3>
                    <p>Students track attendance percentages, exam timetables, grades, loans, and events anytime.</p>
                  </div>
                </div>
                <div className="cms-pillar">
                  <span className="cms-pillar-icon"><LayoutDashboard size={18} /></span>
                  <div>
                    <h3>Audit-Ready Admin Operations</h3>
                    <p>Full create, edit, delete, search, and CSV export controls across all institutional records.</p>
                  </div>
                </div>
              </div>
              <div className="cms-about-actions">
                <button
                  type="button"
                  className="cms-link-btn"
                  onClick={(e) => scrollToSection(e, 'modules')}
                >
                  Explore all 6 modules <ArrowRight size={16} />
                </button>
              </div>
            </motion.div>
          </div>
        </section>

        {/* 4. Platform Features (#features) */}
        <section className="cms-section cms-features" id="features">
          <div className="cms-container">
            <motion.div className="cms-section-header" {...fadeUp}>
              <div>
                <span className="cms-section-kicker">PLATFORM CAPABILITIES</span>
                <h2>
                  Everything your institution needs, <em>engineered cleanly.</em>
                </h2>
              </div>
            </motion.div>

            <div className="cms-features-grid">
              {platformFeatures.map((feature, index) => {
                const Icon = feature.icon;
                return (
                  <motion.article
                    key={feature.title}
                    className="cms-feature-card"
                    initial={reduceMotion ? false : { opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.18 }}
                    transition={{ duration: 0.48, delay: reduceMotion ? 0 : index * 0.065, ease: 'easeOut' }}
                    whileHover={reduceMotion ? undefined : { y: -6, scale: 1.015 }}
                    whileTap={reduceMotion ? undefined : { scale: 0.99 }}
                  >
                    <motion.span
                      className="cms-feature-icon"
                      whileHover={reduceMotion ? undefined : { rotate: -6, scale: 1.08 }}
                      transition={{ type: 'spring', stiffness: 340, damping: 16 }}
                    >
                      <Icon size={21} />
                    </motion.span>
                    <h3>{feature.title}</h3>
                    <p>{feature.text}</p>
                  </motion.article>
                );
              })}
            </div>
          </div>
        </section>

        {/* 5. Six Modules Highlights + Interactive Product Preview (#modules) */}
        <section className="cms-section cms-modules" id="modules">
          <div className="cms-container">
            <motion.div className="cms-section-header" {...fadeUp}>
              <div>
                <span className="cms-section-kicker">THE SIX CORE MODULES</span>
                <h2>
                  Dedicated workspaces for <em>every campus department.</em>
                </h2>
              </div>
              <p>
                Students view personalized academic records while administrators manage catalogs,
                schedules, and approvals across all six modules.
              </p>
            </motion.div>

            <motion.section className="cms-tools-highlight" aria-labelledby="campus-tools-title" {...fadeUp}>
              <div className="cms-tools-heading">
                <div>
                  <span className="cms-section-kicker">THREE CAMPUS TOOLS</span>
                  <h3 id="campus-tools-title">The essentials, <em>working together.</em></h3>
                </div>
                <p>Three simple ways to bring student services, academic progress, and campus life into one connected experience.</p>
              </div>
              <div className="cms-tools-grid">
                {campusTools.map((tool, index) => {
                  const Icon = tool.icon;
                  return (
                    <motion.article
                      className={`cms-tool-card cms-tool-card-${index + 1}`}
                      key={tool.title}
                      initial={reduceMotion ? false : { opacity: 0, y: 16 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.18 }}
                      transition={{ duration: 0.38, delay: reduceMotion ? 0 : index * 0.07 }}
                      whileHover={reduceMotion ? undefined : { y: -4 }}
                    >
                      <span className="cms-tool-icon"><Icon size={20} /></span>
                      <span className="cms-tool-number">TOOL 0{index + 1}</span>
                      <h4>{tool.title}</h4>
                      <p>{tool.description}</p>
                      <div className="cms-tool-modules">
                        {tool.modules.map((module) => <span key={module}>{module}</span>)}
                      </div>
                      <button
                        type="button"
                        onClick={(event) => {
                          setShowcase(tool.previewTarget);
                          scrollToSection(event, 'workspace-preview');
                        }}
                      >
                        Explore this tool <ArrowUpRight size={15} />
                      </button>
                    </motion.article>
                  );
                })}
              </div>
            </motion.section>

            <div className="cms-modules-grid">
              {sixModules.map((mod, index) => {
                const Icon = mod.icon;
                return (
                  <motion.article
                    key={mod.slug}
                    className={`cms-module-card cms-module-card-${mod.slug}`}
                    initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.12 }}
                    transition={{ duration: 0.42, delay: reduceMotion ? 0 : index * 0.05 }}
                    whileHover={reduceMotion ? undefined : { y: -5 }}
                  >
                    <div className="cms-module-card-top">
                      <span className={`cms-module-icon cms-module-icon-${mod.slug}`}>
                        <Icon size={22} />
                        {mod.slug === 'attendance' && (
                          <span className="cms-module-success-mark" aria-hidden="true">
                            <CheckCircle2 size={15} />
                          </span>
                        )}
                        {mod.slug === 'exams' && (
                          <span className="cms-module-chart" aria-hidden="true">
                            <i /><i /><i />
                          </span>
                        )}
                      </span>
                      <span className="cms-module-num">MODULE {mod.num}</span>
                    </div>
                    <h3>{mod.title}</h3>
                    <p>{mod.description}</p>
                    <ul className="cms-module-bullets">
                      {mod.bullets.map((bullet) => (
                        <li key={bullet}>
                          <CheckCircle2 size={14} />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="cms-module-card-actions">
                      <button
                        type="button"
                        className="cms-module-preview-btn"
                        onClick={(e) => {
                          setShowcase(mod.previewTarget);
                          scrollToSection(e, 'workspace-preview');
                        }}
                      >
                        Preview interface <ArrowUpRight size={15} />
                      </button>
                      <button
                        type="button"
                        className="cms-module-login-link"
                        onClick={() => go('student/login')}
                      >
                        Open portal
                      </button>
                    </div>
                  </motion.article>
                );
              })}
            </div>

            {/* Interactive Workspace Preview */}
            <motion.div className="cms-showcase-block" id="workspace-preview" {...fadeUp}>
              <div className="cms-showcase-header">
                <div>
                  <span className="cms-section-kicker">INTERACTIVE INTERFACE PREVIEW</span>
                  <h3>Inspect every portal workflow before you sign in</h3>
                </div>
                <div className="cms-showcase-tabs" role="tablist" aria-label="Module previews">
                  {[
                    ['student', 'Student'],
                    ['admin', 'Admin'],
                    ['attendance', 'Attendance'],
                    ['events', 'Events'],
                    ['exams', 'Exams'],
                    ['library', 'Library'],
                    ['notices', 'Notices'],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={showcase === key}
                      className={showcase === key ? 'is-active' : ''}
                      onClick={() => setShowcase(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="cms-showcase-frame" role="tabpanel" aria-label={`${showcase} preview`}>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={showcase}
                    initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduceMotion ? {} : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.2 }}
                  >
                    <ProductPreview type={showcase} />
                  </motion.div>
                </AnimatePresence>
              </div>
            </motion.div>
          </div>
        </section>

        {/* 6. Campus Events & Announcements Preview (#events) */}
        <section className="cms-section cms-events-section" id="events">
          <div className="cms-container">
            <motion.div className="cms-events-shell" {...fadeUp}>
              <div className="cms-events-top">
                <div>
                  <span className="cms-section-kicker cms-kicker-light">
                    <span className="cms-pulse-dot" />
                    {highlightsError ? 'FEED TEMPORARILY UNAVAILABLE' : hasLiveFeed ? 'LIVE CAMPUS FEED' : 'CAMPUS UPDATES'}
                  </span>
                  <h2>
                    Upcoming Events &amp; <em>Official Notices.</em>
                  </h2>
                  <p>
                    Stay informed on technical symposiums, placement workshops, examination
                    circulars, and central library schedules.
                  </p>
                </div>
                <button
                  type="button"
                  className="cms-btn cms-btn-primary"
                  onClick={() => go('student/login')}
                >
                  Sign in to Register <ArrowUpRight size={16} />
                </button>
              </div>

              {highlightsError && <p className="cms-feed-error" role="alert">{highlightsError}</p>}

              <div className="cms-events-columns">
                <div className="cms-feed-panel">
                  <div className="cms-feed-head">
                    <span><CalendarDays size={16} /> UPCOMING CAMPUS EVENTS</span>
                    <small>{displayEvents.length} upcoming</small>
                  </div>
                  <div className="cms-feed-list">
                    {displayEvents.length ? displayEvents.map((ev) => (
                      <article className="cms-event-item" key={ev.id}>
                        <div className="cms-event-date-box">
                          <span>{ev.date.slice(5, 7)}/{ev.date.slice(8, 10)}</span>
                          <small>{ev.date.slice(0, 4)}</small>
                        </div>
                        <div className="cms-event-info">
                          <div className="cms-event-badges">
                            <span className="cms-tag">{ev.category}</span>
                            <span className="cms-tag cms-tag-status">{ev.status}</span>
                          </div>
                          <h3>{ev.title}</h3>
                          <p>
                            <MapPin size={13} /> {ev.location} · <Clock size={13} /> {ev.time}
                          </p>
                        </div>
                        <button
                          type="button"
                          className="cms-feed-action"
                          onClick={() => go('student/login')}
                          aria-label={`Sign in to register for ${ev.title}`}
                        >
                          Register <ArrowUpRight size={14} />
                        </button>
                      </article>
                    )) : (
                      <p className="cms-feed-empty" role="status">
                        {highlightsError ? 'Event listings are unavailable right now.' : highlights ? 'No upcoming events have been published.' : 'Loading published events…'}
                      </p>
                    )}
                  </div>
                </div>

                <div className="cms-feed-panel">
                  <div className="cms-feed-head">
                    <span><Bell size={16} /> NOTICE BOARD</span>
                    <small>Public Circulars</small>
                  </div>
                  <div className="cms-feed-list">
                    {displayNotices.length ? displayNotices.map((notice) => (
                      <article className="cms-notice-item" key={notice.id}>
                        <div className="cms-notice-meta">
                          {notice.important && <span className="cms-tag-important">IMPORTANT</span>}
                          <time>{notice.date}</time>
                        </div>
                        <h3>{notice.title}</h3>
                        <p>{notice.message}</p>
                      </article>
                    )) : (
                      <p className="cms-feed-empty" role="status">
                        {highlightsError ? 'Public notices are unavailable right now.' : highlights ? 'No public notices have been published.' : 'Loading public notices…'}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* 7. Student Experience & Academic Management Section */}
        <section className="cms-section cms-experience">
          <div className="cms-container">
            <motion.div className="cms-section-header" {...fadeUp}>
              <div>
                <span className="cms-section-kicker">TAILORED WORKSPACES</span>
                <h2>
                  Two specialized portals, <em>one synchronized source of truth.</em>
                </h2>
              </div>
              <p>
                Every action saved by campus administration reflects immediately in student
                dashboards and downloadable reports.
              </p>
            </motion.div>

            <div className="cms-role-grid">
              <motion.article className="cms-role-card cms-role-student" {...fadeUp}>
                <div className="cms-role-head">
                  <span className="cms-role-icon"><GraduationCap size={24} /></span>
                  <div>
                    <span className="cms-role-kicker">FOR STUDENTS</span>
                    <h3>Student Academic Portal</h3>
                  </div>
                </div>
                <p>
                  Sign in with your registered Name, Roll Number, and Password to access your
                  personalized campus dashboard.
                </p>
                <ul>
                  <li><CheckCircle2 size={16} /> Track overall &amp; subject-wise attendance with visual progress rings</li>
                  <li><CheckCircle2 size={16} /> View published exam schedules, marks, percentages, and letter grades</li>
                  <li><CheckCircle2 size={16} /> Browse library catalog availability and monitor due dates</li>
                  <li><CheckCircle2 size={16} /> Register for upcoming college events and review important notices</li>
                </ul>
                <div className="cms-role-actions">
                  <button type="button" className="cms-btn cms-btn-primary" onClick={() => go('student/login')}>
                    Student Login <ArrowUpRight size={16} />
                  </button>
                  <button type="button" className="cms-btn cms-btn-outline-dark" onClick={() => go('student/register')}>
                    Create Student Account
                  </button>
                </div>
              </motion.article>

              <motion.article className="cms-role-card cms-role-admin" {...fadeUp}>
                <div className="cms-role-head">
                  <span className="cms-role-icon"><ShieldCheck size={24} /></span>
                  <div>
                    <span className="cms-role-kicker">FOR FACULTY &amp; STAFF</span>
                    <h3>Administrator Operations Console</h3>
                  </div>
                </div>
                <p>
                  Sign in with your authorized staff credentials to manage institutional records,
                  academic terms, and reports.
                </p>
                <ul>
                  <li><CheckCircle2 size={16} /> Search, add, edit, and inspect complete student profiles by PRN or Roll</li>
                  <li><CheckCircle2 size={16} /> Mark lecture attendance using Department, Academic Year &amp; Division filters</li>
                  <li><CheckCircle2 size={16} /> Manage subjects, exam timetables, marks entry, and result publication</li>
                  <li><CheckCircle2 size={16} /> Issue/return library books and export 7 printable CSV institutional reports</li>
                </ul>
                <div className="cms-role-actions">
                  <button type="button" className="cms-btn cms-btn-navy" onClick={() => go('admin/login')}>
                    Admin Login <ArrowUpRight size={16} />
                  </button>
                </div>
              </motion.article>
            </div>
          </div>
        </section>

        {/* 8. Call-to-Action Banner */}
        <section className="cms-cta-band" id="contact">
          <div className="cms-container cms-cta-inner">
            <motion.div className="cms-cta-copy" {...fadeUp}>
              <span className="cms-section-kicker cms-kicker-light">
                <Sparkles size={14} /> GET STARTED TODAY
              </span>
              <h2>
                Ready to enter your <em>Campus Workspace?</em>
              </h2>
              <p>
                Access your student academic records or sign in to the campus administrator console.
                Need help with your PRN or roll number? Reach out to the Academic Registrar Office.
              </p>
            </motion.div>

            <motion.div className="cms-cta-buttons" {...fadeUp}>
              <button
                type="button"
                className="cms-btn cms-btn-primary cms-btn-lg"
                onClick={() => go('student/login')}
              >
                <GraduationCap size={18} /> Student Login <ArrowUpRight size={16} />
              </button>
              <button
                type="button"
                className="cms-btn cms-btn-glass cms-btn-lg"
                onClick={() => go('admin/login')}
              >
                <ShieldCheck size={18} /> Admin Login <ArrowUpRight size={16} />
              </button>
              <button
                type="button"
                className="cms-cta-register-link"
                onClick={() => go('student/register')}
              >
                New Student Registration →
              </button>
            </motion.div>
          </div>
        </section>
      </main>

      {/* 9. Detailed Footer */}
      <footer className="cms-footer">
        <div className="cms-container">
          <div className="cms-footer-grid">
            <div className="cms-footer-brand-col">
              <BrandLogo light className="cms-footer-logo" />
              <p>
                A full-stack college management portal built on Django and React to streamline
                academic records, attendance, examinations, events, library loans, and campus
                communications.
              </p>
              <div className="cms-footer-pill">
                <Network size={14} /> Academic Session 2026–27
              </div>
            </div>

            <div className="cms-footer-col">
              <h4>Navigation</h4>
              <a href="#home" onClick={(e) => scrollToSection(e, 'home')}>Home</a>
              <a href="#about" onClick={(e) => scrollToSection(e, 'about')}>About Campus</a>
              <a href="#features" onClick={(e) => scrollToSection(e, 'features')}>Platform Features</a>
              <a href="#modules" onClick={(e) => scrollToSection(e, 'modules')}>Six Modules</a>
              <a href="#events" onClick={(e) => scrollToSection(e, 'events')}>Events &amp; Notices</a>
            </div>

            <div className="cms-footer-col">
              <h4>Portal Access</h4>
              <button type="button" onClick={() => go('student/login')}>Student Login</button>
              <button type="button" onClick={() => go('student/register')}>Student Registration</button>
              <button type="button" onClick={() => go('admin/login')}>Admin Login</button>
              <a href="/legacy/">Legacy Django Views</a>
            </div>

            <div className="cms-footer-col cms-footer-contact">
              <h4>Campus Office</h4>
              <div><MapPin size={14} /> <span>Academic Block A, University Campus Road, Pune 411004</span></div>
              <div><Mail size={14} /> <span>registrar@campusportal.edu</span></div>
              <div><Phone size={14} /> <span>+91 (020) 2560-4100</span></div>
              <div><Clock size={14} /> <span>Mon – Sat · 8:30 AM – 5:30 PM</span></div>
            </div>
          </div>

          <div className="cms-footer-bottom">
            <span>© {new Date().getFullYear()} Campus Management System. All rights reserved.</span>
            <button type="button" onClick={(e) => scrollToSection(e, 'home')}>
              Back to top ↑
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function ProductPreview({ type = 'student', compact = false }) {
  const modules = [
    ['students', 'Student Details', GraduationCap],
    ['attendance', 'Attendance', ClipboardCheck],
    ['events', 'Campus Events', CalendarDays],
    ['exams', 'Exams & Results', FileText],
    ['library', 'Library', BookOpen],
    ['notices', 'Notices', Bell],
  ];

  const meta = {
    student: ['STUDENT WORKSPACE', 'Welcome back, Aarav Sharma', 'Overall Attendance 91.4% · Sem 4 Computing'],
    admin: ['ADMINISTRATOR CONSOLE', 'Campus Operations Overview', 'Manage students, subjects, exams, library & reports'],
    attendance: ['ATTENDANCE MODULE', 'Subject-Wise Attendance', 'Track lecture presence across Computer Engineering'],
    events: ['CAMPUS EVENTS MODULE', 'Upcoming College Events', 'Browse schedules, capacities & instant registrations'],
    exams: ['EXAMS & RESULTS', 'Schedules & Published Grades', 'Automated percentage and A–F grading engine'],
    library: ['CENTRAL LIBRARY', 'Book Catalogue & Loans', 'Track available copies, ISBNs, and student due dates'],
    notices: ['CAMPUS NOTICE BOARD', 'Official Announcements', 'Urgent advisories and academic circulars'],
  }[type] || ['CAMPUS WORKSPACE', 'Campus Operations', 'Unified digital campus platform'];

  const isDashboard = type === 'student' || type === 'admin';

  return (
    <div className={`product-preview ${compact ? 'is-compact' : ''}`} aria-label={`${meta[1]} preview`}>
      <div className="product-preview-toolbar">
        <span className="product-preview-brand">
          <BrandMark /> Campus Management
        </span>
        <span className="product-preview-toolbar-right">
          <i />
          <span>{type === 'admin' ? 'Admin' : 'Student'} workspace</span>
          <b><UserRound size={14} /></b>
        </span>
      </div>

      <div className="product-preview-layout">
        <aside className="product-preview-sidebar">
          <span className="product-preview-side-label">WORKSPACE</span>
          {modules.map(([slug, label, Icon]) => (
            <span className={slug === type || (type === 'student' && slug === 'students') ? 'is-current' : ''} key={slug}>
              <Icon size={14} />
              {label}
            </span>
          ))}
        </aside>

        <div className="product-preview-main">
          <div className="product-preview-heading">
            <div>
              <span>{meta[0]}</span>
              <h3>{meta[1]}</h3>
              <p>{meta[2]}</p>
            </div>
            <span className="product-preview-role">
              {type === 'admin' ? <ShieldCheck size={13} /> : <LayoutDashboard size={13} />}
              {type === 'admin' ? 'Staff Portal' : 'Student Portal'}
            </span>
          </div>

          {isDashboard ? (
            <>
              <div className="cms-preview-stats-row">
                {type === 'admin' ? (
                  <>
                    <div><small>Students</small><strong>1,240</strong></div>
                    <div><small>Attendance</small><strong>88.5%</strong></div>
                    <div><small>Books</small><strong>3,420</strong></div>
                  </>
                ) : (
                  <>
                    <div><small>Attendance</small><strong>91.4%</strong></div>
                    <div><small>Open Events</small><strong>4</strong></div>
                    <div><small>Active Loans</small><strong>2</strong></div>
                  </>
                )}
              </div>
              <div className="product-preview-module-grid">
                {modules.map(([slug, label, Icon]) => (
                  <div className="product-preview-module" key={slug}>
                    <span><Icon size={14} /></span>
                    <b>{label}</b>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <ProductPreviewDetail type={type} />
          )}
        </div>
      </div>
    </div>
  );
}

function ProductPreviewDetail({ type }) {
  if (type === 'attendance') {
    return (
      <div className="cms-preview-table">
        <div className="cms-preview-table-head">
          <span>SUBJECT</span><span>LECTURES</span><span>ATTENDED</span><span>RATE</span>
        </div>
        {[
          ['Data Structures (CS-301)', '36', '34', '94.4%'],
          ['Database Systems (CS-302)', '32', '29', '90.6%'],
          ['Operating Systems (CS-303)', '28', '25', '89.3%'],
        ].map((row) => (
          <div className="cms-preview-table-row" key={row[0]}>
            <strong>{row[0]}</strong><span>{row[1]}</span><span>{row[2]}</span><em className="is-good">{row[3]}</em>
          </div>
        ))}
      </div>
    );
  }
  if (type === 'events') {
    return (
      <div className="cms-preview-list">
        {[
          ['Annual Tech Symposium 2026', 'Main Auditorium · Dec 22', 'Open'],
          ['Placement Readiness Workshop', 'Placement Hall · Dec 28', 'Open'],
          ['Spring Cultural Arts Fest', 'Amphitheatre · Jan 08', 'Open'],
        ].map(([title, sub, status]) => (
          <div className="cms-preview-list-row" key={title}>
            <div><strong>{title}</strong><small>{sub}</small></div>
            <span className="cms-preview-pill">{status}</span>
          </div>
        ))}
      </div>
    );
  }
  if (type === 'exams') {
    return (
      <div className="cms-preview-table">
        <div className="cms-preview-table-head">
          <span>SUBJECT</span><span>EXAM</span><span>MARKS</span><span>GRADE</span>
        </div>
        {[
          ['Data Structures', 'Mid-Term', '92 / 100', 'A'],
          ['Database Systems', 'Mid-Term', '84 / 100', 'B'],
          ['Computer Networks', 'Mid-Term', '78 / 100', 'C'],
        ].map((row) => (
          <div className="cms-preview-table-row" key={row[0]}>
            <strong>{row[0]}</strong><span>{row[1]}</span><span>{row[2]}</span><em className="is-good">{row[3]}</em>
          </div>
        ))}
      </div>
    );
  }
  if (type === 'library') {
    return (
      <div className="cms-preview-table">
        <div className="cms-preview-table-head">
          <span>BOOK TITLE</span><span>SHELF</span><span>COPIES</span><span>STATUS</span>
        </div>
        {[
          ['Introduction to Algorithms', 'CS-A1', '4 / 6', 'Available'],
          ['Database System Concepts', 'CS-A2', '3 / 5', 'Available'],
          ['Clean Architecture', 'SE-D1', '2 / 3', 'Available'],
        ].map((row) => (
          <div className="cms-preview-table-row" key={row[0]}>
            <strong>{row[0]}</strong><span>{row[1]}</span><span>{row[2]}</span><em className="is-good">{row[3]}</em>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="cms-preview-list">
      {[
        ['End-Semester Exam Form Submission Window', 'Important · Dec 11', 'Urgent'],
        ['Extended Central Library Reading Hours', 'Everyone · Dec 10', 'Active'],
        ['75% Minimum Attendance Review Notice', 'Students · Dec 09', 'Important'],
      ].map(([title, sub, tag]) => (
        <div className="cms-preview-list-row" key={title}>
          <div><strong>{title}</strong><small>{sub}</small></div>
          <span className="cms-preview-pill">{tag}</span>
        </div>
      ))}
    </div>
  );
}
