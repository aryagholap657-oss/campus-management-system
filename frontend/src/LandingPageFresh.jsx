import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, Award, Bell, BookOpen, Building2, CalendarDays,
  CheckCircle2, ClipboardCheck, Clock, FileText, GraduationCap, LayoutDashboard,
  MapPin, Menu, Network, ShieldCheck, Sparkles, UserCheck, UsersRound, X,
} from 'lucide-react';
import {
  AnimatePresence, animate, motion, useInView, useMotionValue, useReducedMotion, useTransform,
} from 'motion/react';
import { BrandLogo, ProductPreview } from './LandingPage.jsx';

const publicAssetBase = import.meta.env.BASE_URL.replace(/main\/react\/$/, '');
const navItems = [
  ['About', 'about'],
  ['Platform', 'features'],
  ['Modules', 'modules'],
  ['Campus life', 'events'],
  ['Portals', 'portals'],
  ['Contact', 'contact'],
];

const platformFeatures = [
  [ShieldCheck, 'Role-separated access', 'Student and administrator accounts use distinct sign-in paths and permissions.'],
  [ClipboardCheck, 'Attendance, made clear', 'Review lecture records and subject-wise attendance from the right workspace.'],
  [Award, 'Exam and result workflows', 'Manage schedules, marks, grades, and published results in one academic flow.'],
  [BookOpen, 'Library circulation', 'Keep book availability, issue history, due dates, and returns together.'],
  [CalendarDays, 'Events and registrations', 'Share campus activities and manage registrations through student accounts.'],
  [Bell, 'Campus announcements', 'Keep official notices and important academic updates easy to find.'],
];

const modules = [
  { slug: 'students', icon: UsersRound, title: 'Student details', text: 'Manage student identities, academic profiles, and contact details.', tag: 'ACADEMIC RECORDS' },
  { slug: 'attendance', icon: ClipboardCheck, title: 'Attendance', text: 'Record lectures and review subject-wise attendance history.', tag: 'CLASS OPERATIONS' },
  { slug: 'events', icon: CalendarDays, title: 'Campus events', text: 'Publish events, track participation, and keep campus life connected.', tag: 'CAMPUS LIFE' },
  { slug: 'exams', icon: FileText, title: 'Exams & results', text: 'Organize examinations, marks, grades, and published results.', tag: 'ASSESSMENT' },
  { slug: 'library', icon: BookOpen, title: 'Library', text: 'Manage catalogue records, availability, issues, and returns.', tag: 'LEARNING RESOURCES' },
  { slug: 'notices', icon: Bell, title: 'Notices', text: 'Share official updates and important campus announcements.', tag: 'COMMUNICATION' },
];

const campusTools = [
  { icon: UserCheck, title: 'Student services', text: 'Personal academic information and everyday campus services in one place.', tags: ['Student details', 'Attendance', 'Results'] },
  { icon: Award, title: 'Academic operations', text: 'Clear tools for authorized teams to maintain academic records and workflows.', tags: ['Records', 'Exams', 'Reports'] },
  { icon: Building2, title: 'Campus life', text: 'Bring student participation, library access, and campus updates together.', tags: ['Events', 'Library', 'Notices'] },
];

const moduleVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.065, delayChildren: 0.025 } },
};
const cardVariants = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.38, ease: 'easeOut' } },
};

function Reveal({ children, className = '', delay = 0 }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: reduceMotion ? 0 : 0.48, delay: reduceMotion ? 0 : delay, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  );
}

function ForgeCurveBackdrop() {
  const reduceMotion = useReducedMotion();
  const draw = (delay = 0) => ({
    initial: reduceMotion ? false : { pathLength: 0, opacity: 0.08 },
    whileInView: { pathLength: 1, opacity: 0.42 },
    viewport: { once: true, amount: 0.15 },
    transition: { duration: reduceMotion ? 0 : 2.4, delay: reduceMotion ? 0 : delay, ease: 'easeInOut' },
  });

  return (
    <motion.svg
      className="forge-curve-backdrop"
      viewBox="0 0 1440 800"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <motion.path
        d="M-120 330C200 160 330 470 620 350S980 170 1220 300 1490 480 1580 340"
        fill="none"
        stroke="#0F9D92"
        strokeWidth="1.7"
        {...draw(0)}
      />
      <motion.path
        d="M-80 385C240 215 360 525 650 405S1010 225 1250 355 1520 535 1610 395"
        fill="none"
        stroke="#142B4A"
        strokeWidth="1.1"
        {...draw(0.35)}
      />
    </motion.svg>
  );
}

function LiveCounter({ value, label, icon: Icon }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const reduceMotion = useReducedMotion();
  const count = useMotionValue(0);
  const display = useTransform(count, (latest) => Math.round(latest).toLocaleString());
  useEffect(() => {
    if (value == null || !inView) return undefined;
    if (reduceMotion) {
      count.set(value);
      return undefined;
    }
    const control = animate(count, value, { duration: 1.05, ease: [0.22, 0.72, 0.22, 1] });
    return () => control.stop();
  }, [count, inView, reduceMotion, value]);
  return (
    <div className="forge-stat" ref={ref}>
      <span className="forge-stat-icon"><Icon size={17} /></span>
      <strong>{value == null ? '—' : <motion.span>{display}</motion.span>}</strong>
      <span>{label}</span>
    </div>
  );
}

export default function LandingPageFresh({ go }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(() => window.scrollY > 24);
  const [activeNav, setActiveNav] = useState('home');
  const [showcase, setShowcase] = useState('student');
  const [heroTab, setHeroTab] = useState('student');
  const [highlights, setHighlights] = useState(null);
  const [highlightsError, setHighlightsError] = useState('');
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    const observer = 'IntersectionObserver' in window
      ? new IntersectionObserver((entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActiveNav(visible.target.id);
      }, { rootMargin: '-20% 0px -65% 0px', threshold: [0, 0.16, 0.4] })
      : null;
    navItems.forEach(([, id]) => {
      const section = document.getElementById(id);
      if (section) observer?.observe(section);
    });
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
    return () => { active = false; };
  }, []);

  const scrollToSection = (event, id) => {
    event?.preventDefault();
    setMenuOpen(false);
    setActiveNav(id);
    document.getElementById(id)?.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  };
  const displayEvents = (highlights?.events || []).slice(0, 3);
  const displayNotices = (highlights?.notices || []).slice(0, 3);
  const liveStats = [
    { value: 6, label: 'Connected campus modules', icon: Network },
    { value: highlights?.stats?.students ?? null, label: 'Student profiles', icon: UsersRound },
    { value: highlights?.stats?.subjects ?? null, label: 'Academic subjects', icon: BookOpen },
  ];

  return (
    <div className="landing-page forge-landing" style={{ '--forge-campus-image': `url("${publicAssetBase}main/images/campus-hero.jpg")` }}>
      <motion.header
        className={`forge-header ${scrolled ? 'is-scrolled' : ''}`}
        initial={reduceMotion ? false : { y: -14, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: reduceMotion ? 0 : 0.38, ease: 'easeOut' }}
      >
        <nav className="forge-nav" aria-label="Main navigation">
          <a className="forge-brand" href="#home" onClick={(event) => scrollToSection(event, 'home')} aria-label="Campus Management System home">
            <BrandLogo light={!scrolled} className="forge-brand-logo" />
          </a>
          <div className="forge-nav-links">
            {navItems.map(([label, id]) => (
              <motion.a key={id} href={`#${id}`} onClick={(event) => scrollToSection(event, id)} whileHover={reduceMotion ? undefined : { y: -1 }}>
                {label}
                {activeNav === id && <motion.span className="forge-nav-indicator" layoutId="forge-nav-indicator" transition={{ type: 'spring', stiffness: 430, damping: 34 }} />}
              </motion.a>
            ))}
          </div>
          <div className="forge-nav-actions">
            <motion.button type="button" className="forge-nav-student" onClick={() => go('student/login')} whileHover={reduceMotion ? undefined : { y: -2 }} whileTap={reduceMotion ? undefined : { scale: 0.98 }}>Student login <ArrowUpRight size={15} /></motion.button>
            <motion.button type="button" className="forge-nav-admin" onClick={() => go('admin/login')} whileHover={reduceMotion ? undefined : { y: -2 }} whileTap={reduceMotion ? undefined : { scale: 0.98 }}>Admin <ArrowUpRight size={15} /></motion.button>
          </div>
          <motion.button
            type="button"
            className="forge-menu-toggle"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMenuOpen((open) => !open)}
            whileTap={reduceMotion ? undefined : { scale: 0.94 }}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </motion.button>
        </nav>
        <AnimatePresence initial={false}>
          {menuOpen && (
            <motion.div className="forge-mobile-drawer" initial={reduceMotion ? false : { opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? {} : { opacity: 0, y: -8 }} transition={{ duration: reduceMotion ? 0 : 0.18 }}>
              {navItems.map(([label, id]) => <a key={id} href={`#${id}`} onClick={(event) => scrollToSection(event, id)}>{label}</a>)}
              <button type="button" onClick={() => { setMenuOpen(false); go('student/login'); }}>Student login <ArrowUpRight size={15} /></button>
              <button type="button" onClick={() => { setMenuOpen(false); go('admin/login'); }}>Admin login <ArrowUpRight size={15} /></button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.header>

      <main>
        <section className="forge-hero" id="home">
          <div className="forge-hero-photo" aria-hidden="true" />
          <div className="forge-hero-veil" aria-hidden="true" />
          <div className="forge-hero-grain" aria-hidden="true" />
          <div className="forge-hero-orbit forge-orbit-one" aria-hidden="true" />
          <div className="forge-hero-orbit forge-orbit-two" aria-hidden="true" />
          <div className="forge-container forge-hero-grid">
            <motion.div className="forge-hero-copy" initial={reduceMotion ? false : { opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.58, delay: reduceMotion ? 0 : 0.08, ease: 'easeOut' }}>
              <span className="forge-eyebrow"><i /> CAMPUS OPERATIONS, IN A NEW LIGHT</span>
              <h1>One campus.<br />A clearer way<br /><em>forward.</em></h1>
              <p>Bring student services, academic progress, campus events, and everyday administration into one considered digital experience.</p>
              <div className="forge-hero-actions">
                <motion.button type="button" className="forge-button forge-button-teal" onClick={() => go('student/login')} whileHover={reduceMotion ? undefined : { y: -3 }} whileTap={reduceMotion ? undefined : { scale: 0.98 }}>Enter student portal <ArrowUpRight size={17} /></motion.button>
                <motion.a className="forge-button forge-button-glass" href="#modules" onClick={(event) => scrollToSection(event, 'modules')} whileHover={reduceMotion ? undefined : { y: -3 }} whileTap={reduceMotion ? undefined : { scale: 0.98 }}>Explore the platform <ArrowRight size={16} /></motion.a>
              </div>
              <div className="forge-hero-admin"><span>Campus team?</span><button type="button" onClick={() => go('admin/login')}>Administrator sign in <ArrowUpRight size={14} /></button></div>
              <div className="forge-hero-proof"><span><CheckCircle2 size={15} /> Role-based workspaces</span><span><CheckCircle2 size={15} /> Six connected modules</span></div>
            </motion.div>

            <motion.div className="forge-hero-visual" initial={reduceMotion ? false : { opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: reduceMotion ? 0 : 0.58, delay: reduceMotion ? 0 : 0.18, ease: 'easeOut' }}>
              <div className="forge-preview-heading"><span>THE CAMPUS DESK</span><span><i /> Workspace preview</span></div>
              <div className="forge-preview-switch" role="tablist" aria-label="Hero workspace preview">
                {['student', 'admin'].map((role) => <button key={role} type="button" role="tab" aria-selected={heroTab === role} className={heroTab === role ? 'is-active' : ''} onClick={() => setHeroTab(role)}>{role === 'student' ? <GraduationCap size={15} /> : <ShieldCheck size={15} />}{role === 'student' ? 'Student' : 'Administrator'}</button>)}
              </div>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div className="forge-preview-stage" key={heroTab} initial={reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? {} : { opacity: 0, y: -5 }} transition={{ duration: reduceMotion ? 0 : 0.2 }}>
                  <ProductPreview type={heroTab} compact />
                </motion.div>
              </AnimatePresence>
              <div className="forge-preview-foot"><span><i /> Secure portal</span><span>Illustrative interface · no live student data</span></div>
              <motion.div className="forge-floating-note" animate={reduceMotion ? undefined : { y: [0, -5, 0] }} transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}><span><LayoutDashboard size={17} /></span><div><b>Built around your campus</b><small>Student to administration</small></div></motion.div>
            </motion.div>
          </div>
          <a className="forge-scroll-cue" href="#about" onClick={(event) => scrollToSection(event, 'about')}>SCROLL TO EXPLORE <span /></a>
        </section>

        <section className="forge-stats" aria-label="Campus platform statistics">
          <div className="forge-container forge-stats-row">{liveStats.map((item) => <LiveCounter key={item.label} {...item} />)}<div className="forge-stats-note"><span className="forge-kicker">ONE CONNECTED EXPERIENCE</span><p>Purpose-built for campus services and academic work.</p></div></div>
        </section>

        <section className="forge-section forge-about" id="about">
          <ForgeCurveBackdrop />
          <div className="forge-container forge-about-grid">
            <Reveal className="forge-about-visual">
              <div className="forge-about-image" role="img" aria-label="Campus architecture and student spaces" />
              <div className="forge-about-stamp"><span>CMS</span><b>Campus<br />Management</b></div>
              <span className="forge-photo-caption"><Building2 size={14} /> A more connected campus day</span>
            </Reveal>
            <Reveal className="forge-about-copy" delay={0.06}>
              <span className="forge-kicker">A CAMPUS, CONNECTED</span>
              <h2>Everyday campus work,<br /><em>with room to breathe.</em></h2>
              <p>Campus Management brings the academic information students need and the operational tools campus teams use into dedicated, role-aware workspaces.</p>
              <div className="forge-about-points">
                <div><span>01</span><div><b>One clear view</b><p>Academic records, attendance, and results stay easy to follow.</p></div></div>
                <div><span>02</span><div><b>Tools that work together</b><p>Events, library circulation, and campus notices have a home.</p></div></div>
                <div><span>03</span><div><b>Access with purpose</b><p>Students and administrators see the workspace for their role.</p></div></div>
              </div>
              <a className="forge-text-link" href="#features" onClick={(event) => scrollToSection(event, 'features')}>Discover the platform <ArrowUpRight size={16} /></a>
            </Reveal>
          </div>
        </section>

        <section className="forge-section forge-capabilities" id="features">
          <ForgeCurveBackdrop />
          <div className="forge-container">
            <Reveal className="forge-section-heading">
              <div><span className="forge-kicker">MADE FOR CAMPUS LIFE</span><h2>The right tools.<br /><em>In the right place.</em></h2></div>
            </Reveal>
            <motion.div className="forge-feature-grid" variants={moduleVariants} initial={reduceMotion ? false : 'hidden'} whileInView={reduceMotion ? undefined : 'visible'} viewport={{ once: true, amount: 0.12 }}>
              {platformFeatures.map(([Icon, title, text], index) => (
                <motion.article className="forge-feature-card" key={title} variants={cardVariants} whileHover={reduceMotion ? undefined : { y: -5 }} whileTap={reduceMotion ? undefined : { scale: 0.99 }}>
                  <span className="forge-feature-index">0{index + 1}</span><span className="forge-icon"><Icon size={21} /></span><h3>{title}</h3><p>{text}</p>
                </motion.article>
              ))}
            </motion.div>
          </div>
        </section>

        <section className="forge-section forge-modules" id="modules">
          <div className="forge-container">
            <Reveal className="forge-section-heading forge-modules-heading">
              <div><span className="forge-kicker">SIX CONNECTED MODULES</span><h2>Campus, in<br /><em>good order.</em></h2></div>
            </Reveal>
            <motion.div className="forge-module-grid" variants={moduleVariants} initial={reduceMotion ? false : 'hidden'} whileInView={reduceMotion ? undefined : 'visible'} viewport={{ once: true, amount: 0.08 }}>
              {modules.map((item, index) => {
                const Icon = item.icon;
                return (
                  <motion.article className={`forge-module-card forge-module-${item.slug}`} key={item.slug} variants={cardVariants} whileHover={reduceMotion ? undefined : { y: -6 }} whileTap={reduceMotion ? undefined : { scale: 0.99 }}>
                    <div className="forge-module-top"><span className="forge-module-icon"><Icon size={21} />{item.slug === 'attendance' && <CheckCircle2 className="forge-success-check" size={16} />}{item.slug === 'exams' && <span className="forge-mini-chart"><i /><i /><i /></span>}</span><span>0{index + 1} / 06</span></div>
                    <span className="forge-module-tag">{item.tag}</span><h3>{item.title}</h3><p>{item.text}</p>
                    <button type="button" onClick={() => { setShowcase(item.slug === 'students' ? 'student' : item.slug); scrollToSection(null, 'showcase'); }}>Explore module <ArrowUpRight size={15} /></button>
                  </motion.article>
                );
              })}
            </motion.div>
          </div>
        </section>

        <section className="forge-section forge-tools">
          <ForgeCurveBackdrop />
          <div className="forge-container">
            <Reveal className="forge-tools-panel">
              <div className="forge-tools-heading"><div><span className="forge-kicker">THREE CAMPUS TOOLS</span><h2>Connected by<br /><em>the way you work.</em></h2></div></div>
              <div className="forge-tools-grid">
                {campusTools.map((tool, index) => {
                  const Icon = tool.icon;
                  return <motion.article className={`forge-tool-card forge-tool-${index + 1}`} key={tool.title} initial={reduceMotion ? false : { opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: reduceMotion ? 0 : 0.4, delay: reduceMotion ? 0 : index * 0.07 }} whileHover={reduceMotion ? undefined : { y: -5 }}>
                    <span className="forge-tool-icon"><Icon size={21} /></span><span className="forge-tool-number">TOOL 0{index + 1}</span><h3>{tool.title}</h3><p>{tool.text}</p><div className="forge-tool-tags">{tool.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
                    <button type="button" onClick={() => { setShowcase(tool.title === 'Student services' ? 'student' : tool.title === 'Academic operations' ? 'admin' : 'events'); scrollToSection(null, 'showcase'); }}>View workspace <ArrowUpRight size={15} /></button>
                  </motion.article>;
                })}
              </div>
            </Reveal>
          </div>
        </section>

        <section className="forge-section forge-showcase" id="showcase">
          <div className="forge-container">
            <Reveal className="forge-section-heading">
              <div><span className="forge-kicker">TAKE A CLOSER LOOK</span><h2>A workspace for<br /><em>what matters.</em></h2></div>
            </Reveal>
            <div className="forge-showcase-tabs" role="tablist" aria-label="Campus workspace previews">
              {[
                ['student', 'Student'], ['admin', 'Admin'], ['attendance', 'Attendance'],
                ['events', 'Events'], ['exams', 'Exams'], ['library', 'Library'], ['notices', 'Notices'],
              ].map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={showcase === key} className={showcase === key ? 'is-active' : ''} onClick={() => setShowcase(key)}>{label}</button>)}
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div className="forge-showcase-frame" key={showcase} role="tabpanel" aria-label={`${showcase} workspace preview`} initial={reduceMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={reduceMotion ? {} : { opacity: 0, y: -7 }} transition={{ duration: reduceMotion ? 0 : 0.22 }}>
                <ProductPreview type={showcase} />
              </motion.div>
            </AnimatePresence>
          </div>
        </section>

        <section className="forge-section forge-campus-feed" id="events">
          <ForgeCurveBackdrop />
          <div className="forge-container">
            <Reveal className="forge-feed-heading"><div><span className="forge-kicker">{highlightsError ? 'CAMPUS FEED UNAVAILABLE' : 'CAMPUS LIFE, IN THE LOOP'}</span><h2>What’s happening<br /><em>on campus.</em></h2></div></Reveal>
            {highlightsError && <p className="forge-feed-error" role="alert">{highlightsError}</p>}
            <div className="forge-feed-grid">
              <Reveal className="forge-feed-panel">
                <div className="forge-feed-title"><span><CalendarDays size={17} /> UPCOMING EVENTS</span><small>{displayEvents.length} published</small></div>
                {displayEvents.length ? displayEvents.map((event) => <article className="forge-event-row" key={event.id}><span className="forge-event-date">{event.date.slice(5, 7)}/{event.date.slice(8, 10)}<small>{event.date.slice(0, 4)}</small></span><div><span className="forge-event-category">{event.category} · {event.status}</span><h3>{event.title}</h3><p><MapPin size={13} /> {event.location} <span>·</span> <Clock size={13} /> {event.time}</p></div><button type="button" aria-label={`Sign in to register for ${event.title}`} onClick={() => go('student/login')}><ArrowUpRight size={16} /></button></article>) : <p className="forge-feed-empty" role="status">{highlightsError ? 'Event listings are unavailable right now.' : highlights ? 'No upcoming events have been published.' : 'Loading published events…'}</p>}
              </Reveal>
              <Reveal className="forge-feed-panel" delay={0.06}>
                <div className="forge-feed-title"><span><Bell size={17} /> OFFICIAL NOTICES</span><small>Campus bulletin</small></div>
                {displayNotices.length ? displayNotices.map((notice) => <article className="forge-notice-row" key={notice.id}><div><span>{notice.important ? 'PRIORITY' : 'NOTICE'}</span><time>{notice.date}</time></div><h3>{notice.title}</h3><p>{notice.message}</p></article>) : <p className="forge-feed-empty" role="status">{highlightsError ? 'Public notices are unavailable right now.' : highlights ? 'No public notices have been published.' : 'Loading published notices…'}</p>}
              </Reveal>
            </div>
          </div>
        </section>

        <section className="forge-section forge-portals" id="portals">
          <ForgeCurveBackdrop />
          <div className="forge-container">
            <Reveal className="forge-section-heading"><div><span className="forge-kicker">TWO CLEAR PATHS IN</span><h2>One campus.<br /><em>Your workspace.</em></h2></div></Reveal>
            <div className="forge-portals-grid">
              <motion.article className="forge-portal-card forge-portal-student" whileHover={reduceMotion ? undefined : { y: -5 }}><span className="forge-portal-icon"><GraduationCap size={23} /></span><span className="forge-kicker">FOR STUDENTS</span><h3>Your campus life,<br />within reach.</h3><p>Review your profile, attendance, published results, library loans, events, and notices.</p><div className="forge-portal-links"><button type="button" onClick={() => go('student/login')}>Student login <ArrowUpRight size={16} /></button><button type="button" onClick={() => go('student/register')}>Create an account <ArrowRight size={15} /></button></div></motion.article>
              <motion.article className="forge-portal-card forge-portal-admin" whileHover={reduceMotion ? undefined : { y: -5 }}><span className="forge-portal-icon"><ShieldCheck size={23} /></span><span className="forge-kicker">FOR CAMPUS TEAMS</span><h3>Campus operations,<br />in good order.</h3><p>Maintain student records, attendance, events, examination workflows, library inventory, and notices.</p><div className="forge-portal-links"><button type="button" onClick={() => go('admin/login')}>Administrator login <ArrowUpRight size={16} /></button></div></motion.article>
            </div>
          </div>
        </section>

        <section className="forge-contact" id="contact">
          <div className="forge-container forge-contact-inner">
            <Reveal><span className="forge-kicker">YOUR CAMPUS, IN SYNC</span><h2>Make room for<br /><em>better campus days.</em></h2><p>Sign in to the workspace available to your role and pick up where your campus work begins.</p></Reveal>
            <div className="forge-contact-actions"><motion.button type="button" className="forge-button forge-button-teal" onClick={() => go('student/login')} whileHover={reduceMotion ? undefined : { y: -3 }}>Student login <ArrowUpRight size={16} /></motion.button><motion.button type="button" className="forge-button forge-button-outline" onClick={() => go('admin/login')} whileHover={reduceMotion ? undefined : { y: -3 }}>Admin login <ArrowUpRight size={16} /></motion.button></div>
            <span className="forge-contact-orbit" aria-hidden="true" />
          </div>
        </section>
      </main>

      <footer className="forge-footer">
        <div className="forge-container">
          <div className="forge-footer-grid">
            <div className="forge-footer-brand"><BrandLogo light className="forge-footer-logo" /><p>A considered home for student services and campus administration.</p><span><Network size={14} /> Smart Campus. Better Tomorrow.</span></div>
            <div><h3>Explore</h3>{navItems.slice(0, 4).map(([label, id]) => <a key={id} href={`#${id}`} onClick={(event) => scrollToSection(event, id)}>{label}</a>)}</div>
            <div><h3>Campus modules</h3>{modules.map((item) => <a key={item.slug} href="#modules" onClick={(event) => scrollToSection(event, 'modules')}>{item.title}</a>)}</div>
            <div><h3>Portal access</h3><button type="button" onClick={() => go('student/login')}>Student login <ArrowUpRight size={13} /></button><button type="button" onClick={() => go('student/register')}>Student registration <ArrowUpRight size={13} /></button><button type="button" onClick={() => go('admin/login')}>Admin login <ArrowUpRight size={13} /></button></div>
          </div>
          <div className="forge-footer-bottom"><span>© {new Date().getFullYear()} Campus Management System</span><button type="button" onClick={(event) => scrollToSection(event, 'home')}>Back to top ↑</button></div>
        </div>
      </footer>
    </div>
  );
}
