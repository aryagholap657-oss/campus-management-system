import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  BookOpen, Bell, CalendarDays, ChevronDown, ChevronLeft, ChevronRight,
  ClipboardCheck, Download, Eye, EyeOff, FileText, GraduationCap, IdCard,
  LayoutDashboard, LogOut, Menu, Network, Pencil, Plus, Printer, Search,
  Settings, ShieldCheck, Trash2, UserRound, UsersRound, X,
} from 'lucide-react';
import {
  AnimatePresence, MotionConfig, animate, motion, useMotionValue, useReducedMotion, useTransform,
} from 'motion/react';
import { BrandLogo, BrandMark } from './LandingPage.jsx';
import LandingPage from './LandingPageFresh.jsx';
import './style.css';
import './redesign.css';
import './landing-redesign.css';
import './portal-art-direction.css';

const api = async (url, options = {}) => {
  const method = options.method || 'GET';
  const headers = { ...(options.headers || {}) };
  if (!['GET', 'HEAD'].includes(method)) {
    headers['Content-Type'] = 'application/json';
    headers['X-CSRFToken'] =
      document.cookie.split('; ').find((item) => item.startsWith('csrftoken='))?.split('=').slice(1).join('=') ||
      document.querySelector('meta[name="csrf-token"]')?.content ||
      '';
  }
  const response = await fetch(url, { ...options, method, headers, credentials: 'same-origin' });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const fieldErrors = Object.entries(body.errors || {})
      .map(([field, errors]) => {
        const entries = Array.isArray(errors) ? errors : [errors];
        const details = entries
          .map((error) => (typeof error === 'string' ? error : error?.message))
          .filter(Boolean)
          .join(', ');
        return details ? `${field}: ${details}` : '';
      })
      .filter(Boolean);
    throw new Error([body.error || 'Something went wrong. Please try again.', ...fieldErrors].join(' '));
  }
  return body;
};

const EMPTY_FORM_VALUES = Object.freeze({});
const moduleUrl = (role, slug) => `/api/${role}/modules/${slug}/`;
const publicAssetBase = import.meta.env.BASE_URL.replace(/main\/react\/$/, '');
const moduleIconNames = {
  students: 'student',
  attendance: 'attendance',
  events: 'events',
  exams: 'exams',
  library: 'library',
  notices: 'notices',
};
const staggeredCards = { hidden: {}, visible: { transition: { staggerChildren: 0.06, delayChildren: 0.02 } } };
const cardEntrance = {
  hidden: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.34, ease: 'easeOut' } },
};

function App() {
  const reduceMotion = useReducedMotion();
  const pathScreen = () => {
    const path = location.pathname.replace(/^\/+|\/+$/g, '');
    if (path === 'student/login') return 'student/login';
    if (path === 'student/register') return 'student/register';
    if (path === 'student/dashboard') return 'student/dashboard';
    if (path === 'student/profile') return 'student/profile';
    if (path.startsWith('student/modules/')) return `student/module/${path.split('/')[2]}`;
    if (path === 'campus-admin/login') return 'admin/login';
    if (path === 'campus-admin/dashboard') return 'admin/dashboard';
    if (path === 'campus-admin/reports') return 'admin/reports';
    if (path.startsWith('campus-admin/modules/')) return `admin/module/${path.split('/')[2]}`;
    return 'home';
  };
  const entryScreen = location.hash.startsWith('#/') ? location.hash.slice(2) : pathScreen();
  const [screen, setScreen] = useState(entryScreen);
  const [session, setSession] = useState(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const go = (next) => {
    const value = next.replace(/^#?\/?/, '');
    setScreen(value || 'home');
    location.hash = value === 'home' ? '' : `/${value}`;
    window.scrollTo(0, 0);
    setNotice('');
  };

  const refreshSession = async () => {
    const data = await api('/api/session/');
    setSession(data.authenticated ? data : null);
    setSessionReady(true);
    return data;
  };

  useEffect(() => {
    refreshSession()
      .catch(() => setSession(null))
      .finally(() => setSessionReady(true));
    const change = () => setScreen(location.hash.startsWith('#/') ? location.hash.slice(2) : pathScreen());
    addEventListener('hashchange', change);
    return () => removeEventListener('hashchange', change);
  }, []);

  const submitAuth = async (event, action) => {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await api(`/api/auth/${action}/`, { method: 'POST', body: JSON.stringify(values) });
      if (action === 'register') {
        go('student/login');
        setNotice('Your account is ready. Sign in with your name, roll number, and password.');
      } else {
        const data = await refreshSession();
        go(`${data.role}/dashboard`);
      }
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    setBusy(true);
    try {
      await api('/api/auth/logout/', { method: 'POST', body: '{}' });
      setSession(null);
      go('home');
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  };

  const parts = screen.split('/');
  const role = parts[0];
  const isAuthPage = screen === 'student/login' || screen === 'admin/login' || screen === 'student/register';

  let page;
  if (screen === 'home') {
    page = <LandingPage go={go} />;
  } else if (isAuthPage) {
    page = <AuthPage type={screen} go={go} onSubmit={submitAuth} busy={busy} notice={notice} />;
  } else if (!sessionReady) {
    page = <SessionBootScreen />;
  } else if (!session) {
    page = (
      <AuthPage
        type={role === 'admin' ? 'admin/login' : 'student/login'}
        go={go}
        onSubmit={submitAuth}
        busy={busy}
        notice={notice}
      />
    );
  } else if (role !== session.role || parts[1] === 'dashboard') {
    page = <Dashboard session={session} go={go} logout={logout} currentScreen={`${session.role}/dashboard`} />;
  } else if (role === 'student' && parts[1] === 'profile') {
    page = (
      <StudentProfilePage
        session={session}
        go={go}
        logout={logout}
        setNotice={setNotice}
        notice={notice}
        currentScreen="student/profile"
      />
    );
  } else if (role === 'admin' && parts[1] === 'reports') {
    page = (
      <AdminReportsPage
        session={session}
        go={go}
        logout={logout}
        currentScreen="admin/reports"
      />
    );
  } else if (parts[1] === 'module' && parts[2]) {
    page = (
      <ModulePage
        role={role}
        slug={parts[2]}
        session={session}
        go={go}
        logout={logout}
        setNotice={setNotice}
        notice={notice}
        currentScreen={`${role}/module/${parts[2]}`}
      />
    );
  } else {
    page = <Dashboard session={session} go={go} logout={logout} currentScreen={`${session.role}/dashboard`} />;
  }

  const pageKey = screen === 'home' ? 'home' : !sessionReady && !isAuthPage ? 'boot' : session ? `${session.role}:${screen}` : `auth:${screen}`;
  const enter = reduceMotion ? {} : { opacity: 0, y: 8 };
  const visible = { opacity: 1, y: 0 };
  const exit = reduceMotion ? {} : { opacity: 0, y: -5 };

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          className="app-screen"
          key={pageKey}
          initial={enter}
          animate={visible}
          exit={exit}
          transition={{ duration: reduceMotion ? 0 : 0.2, ease: 'easeOut' }}
        >
          {page}
        </motion.div>
      </AnimatePresence>
    </MotionConfig>
  );
}

function SessionBootScreen() {
  return (
    <div className="cms-boot-screen" role="status" aria-live="polite">
      <div className="cms-boot-card">
        <BrandMark className="cms-boot-mark" />
        <div className="cms-spinner" aria-hidden="true" />
        <strong>Restoring your campus workspace…</strong>
        <span>Verifying authenticated session</span>
      </div>
    </div>
  );
}

function FeatureIcon({ name, className = '' }) {
  const icons = {
    student: GraduationCap,
    attendance: ClipboardCheck,
    events: CalendarDays,
    exams: FileText,
    library: BookOpen,
    academic: GraduationCap,
    notices: Bell,
    layout: LayoutDashboard,
    settings: Settings,
    bell: Bell,
    user: UserRound,
    id: IdCard,
    eye: Eye,
    eyeOff: EyeOff,
    roles: UsersRound,
    connected: Network,
    secure: ShieldCheck,
  };
  const Icon = icons[name] || Network;
  return <Icon className={`landing-icon-svg ${className}`} size={22} strokeWidth={1.75} aria-hidden="true" />;
}

function ModuleIcon({ slug, className = '' }) {
  return <FeatureIcon name={moduleIconNames[slug] || 'connected'} className={className} />;
}

function AuthPage({ type, go, onSubmit, busy, notice }) {
  const isAdmin = type === 'admin/login';
  const register = type === 'student/register';
  const reduceMotion = useReducedMotion();
  const loginFields = { hidden: {}, visible: { transition: { staggerChildren: 0.06, delayChildren: 0.08 } } };
  const loginFieldEntrance = {
    hidden: { opacity: 0, y: 8 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.28, ease: 'easeOut' } },
  };
  const switchText = isAdmin ? (
    <>
      Logging in as a student?{' '}
      <a href="#/student/login" onClick={(e) => { e.preventDefault(); go('student/login'); }}>
        Student login
      </a>
    </>
  ) : register ? (
    <>
      Already registered?{' '}
      <a href="#/student/login" onClick={(e) => { e.preventDefault(); go('student/login'); }}>
        Log in
      </a>
    </>
  ) : (
    <>
      New here?{' '}
      <a href="#/student/register" onClick={(e) => { e.preventDefault(); go('student/register'); }}>
        Register as a student
      </a>{' '}
      · Admin?{' '}
      <a href="#/admin/login" onClick={(e) => { e.preventDefault(); go('admin/login'); }}>
        Log in here
      </a>
    </>
  );

  return (
    <div
      className={`portal-page branded-portal ${isAdmin ? 'admin-portal' : ''}`}
      style={{ '--portal-campus-image': `url("${publicAssetBase}main/images/campus-hero.jpg")` }}
    >
      <header className="portal-header">
        <a className="portal-brand" href="#" onClick={(e) => { e.preventDefault(); go('home'); }}>
          <BrandLogo light className="portal-brand-logo" />
        </a>
        <button className="portal-home-link" onClick={() => go('home')}>
          <FeatureIcon name="connected" /> Back to home
        </button>
      </header>

      <main className={`portal-main ${register ? 'registration-main' : ''}`}>
        <div className="portal-layout">
          <motion.aside
            className="portal-aside"
            initial={reduceMotion ? false : { opacity: 0, x: -14 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.38, ease: 'easeOut' }}
          >
            <span className="portal-aside-icon">
              <ModuleIcon slug={isAdmin ? 'notices' : 'students'} />
            </span>
            <span className="section-kicker">{isAdmin ? 'CAMPUS TEAM ACCESS' : 'YOUR CAMPUS, CONNECTED'}</span>
            <h2>{isAdmin ? 'One workspace for campus operations.' : 'Your campus services, in one place.'}</h2>
            <p>
              {isAdmin
                ? 'Manage authorized campus records and academic services through your administrator dashboard.'
                : 'Check attendance, exam schedules, published grades, library loans, and campus events anytime.'}
            </p>
            <div className="portal-aside-line">
              <span /><span /><span />
            </div>
          </motion.aside>

          <motion.section
            className={`portal-card ${register ? 'registration-card' : ''}`}
            initial={reduceMotion ? false : { opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.4, delay: reduceMotion ? 0 : 0.04, ease: 'easeOut' }}
          >
            <span className="portal-card-logo">
              <BrandMark />
            </span>
            <span className="section-kicker">
              {isAdmin ? 'ADMINISTRATOR PORTAL' : register ? 'STUDENT ACCOUNT' : 'STUDENT PORTAL'}
            </span>
            <h1 className="portal-title">
              {isAdmin ? <>Admin <em>Login</em></> : register ? <>Student <em>Registration</em></> : <>Student <em>Login</em></>}
            </h1>
            <p className="portal-copy">
              {isAdmin
                ? 'Welcome back. Sign in with your authorized administrator credentials.'
                : register
                  ? 'Create your student profile with your name, roll number, and password.'
                  : 'Welcome back. Sign in with your registered name, roll number, and password.'}
            </p>
            {notice && <p className="portal-error" role="alert">{notice}</p>}
            <motion.form
              className="portal-form"
              onSubmit={(e) => onSubmit(e, register ? 'register' : 'login')}
              variants={loginFields}
              initial={reduceMotion ? false : 'hidden'}
              animate="visible"
            >
              {register ? (
                <>
                  <motion.div className="portal-form-field" variants={loginFieldEntrance}>
                    <Field field={{ name: 'name', label: 'Student Name', placeholder: 'Enter your full name', icon: 'user', required: true, autoComplete: 'name' }} />
                  </motion.div>
                  <motion.div className="portal-form-field" variants={loginFieldEntrance}>
                    <Field field={{ name: 'student_id', label: 'Roll Number', placeholder: 'Enter your roll number', icon: 'id', required: true, autoComplete: 'username' }} />
                  </motion.div>
                  <motion.div className="portal-form-field" variants={loginFieldEntrance}>
                    <Field field={{ name: 'password', label: 'Password', placeholder: 'Create a strong password', icon: 'secure', required: true, type: 'password', autoComplete: 'new-password' }} />
                  </motion.div>
                </>
              ) : isAdmin ? (
                <>
                  <motion.div className="portal-form-field" variants={loginFieldEntrance}>
                    <Field field={{ name: 'username', label: 'Admin Username', placeholder: 'Enter your username', icon: 'user', required: true, autoComplete: 'username' }} />
                  </motion.div>
                  <motion.div className="portal-form-field" variants={loginFieldEntrance}>
                    <Field field={{ name: 'password', label: 'Password', placeholder: 'Enter your password', icon: 'secure', required: true, type: 'password' }} />
                  </motion.div>
                  <input type="hidden" name="role" value="admin" />
                </>
              ) : (
                <>
                  <motion.div className="portal-form-field" variants={loginFieldEntrance}>
                    <Field field={{ name: 'name', label: 'Student Name', placeholder: 'Enter your registered name', icon: 'user', required: true, autoComplete: 'name' }} />
                  </motion.div>
                  <motion.div className="portal-form-field" variants={loginFieldEntrance}>
                    <Field field={{ name: 'student_id', label: 'Roll Number', placeholder: 'Enter your roll number', icon: 'id', required: true, autoComplete: 'username' }} />
                  </motion.div>
                  <motion.div className="portal-form-field" variants={loginFieldEntrance}>
                    <Field field={{ name: 'password', label: 'Password', placeholder: 'Enter your password', icon: 'secure', required: true, type: 'password' }} />
                  </motion.div>
                  <input type="hidden" name="role" value="student" />
                </>
              )}
              <motion.button
                className="button button-primary portal-submit"
                variants={loginFieldEntrance}
                disabled={busy}
                type="submit"
              >
                {busy ? 'Please wait…' : register ? 'Create student account' : isAdmin ? 'Sign in to admin portal' : 'Sign in to student portal'}{' '}
                <span>↗</span>
              </motion.button>
            </motion.form>
            <p className="portal-switch">{switchText}</p>
          </motion.section>
        </div>
      </main>
    </div>
  );
}

function Dashboard({ session, go, logout, currentScreen }) {
  const admin = session.role === 'admin';
  const reduceMotion = useReducedMotion();
  return (
    <PortalFrame session={session} go={go} logout={logout} admin={admin} pageTitle="Dashboard" currentScreen={currentScreen}>
      <div className="dashboard-main">
        <motion.section
          className="dashboard-welcome"
          initial={reduceMotion ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.42, ease: 'easeOut' }}
        >
          <div>
            <span className="section-kicker">{admin ? 'CAMPUS TEAM SPACE' : 'YOUR CAMPUS SPACE'}</span>
            <h1 className="portal-title">
              Welcome, <em>{session.name}!</em>
            </h1>
            <p>
              {admin
                ? 'Manage campus records from one place. Choose a module or inspect real-time metrics below.'
                : 'Track your academic attendance, exam results, library loans, events, and campus notices.'}
            </p>
          </div>
          <span className="dashboard-welcome-icon">
            <FeatureIcon name={admin ? 'secure' : 'student'} />
          </span>
        </motion.section>

        {!admin && <StudentIdentitySummary profile={session.profile} go={go} />}
        <DashboardInsights role={session.role} go={go} />

        <motion.section
          className="dashboard-grid"
          aria-label="Campus modules"
          variants={staggeredCards}
          initial={reduceMotion ? false : 'hidden'}
          animate="visible"
        >
          {session.modules.map((item, index) => (
            <motion.a
              className="dashboard-tile dashboard-link-tile"
              variants={cardEntrance}
              whileHover={reduceMotion ? undefined : { y: -5 }}
              whileTap={reduceMotion ? undefined : { scale: 0.99 }}
              key={item.slug}
              href={`#/${session.role}/module/${item.slug}`}
              onClick={(e) => {
                e.preventDefault();
                go(`${session.role}/module/${item.slug}`);
              }}
            >
              <span className="dashboard-tile-icon">
                <ModuleIcon slug={item.slug} />
              </span>
              <span className="dashboard-label">
                {admin ? 'MANAGEMENT MODULE' : 'CAMPUS MODULE'} {String(index + 1).padStart(2, '0')}
              </span>
              <h2>{item.title}</h2>
              <p>{item.description}</p>
              <span className="dashboard-status">
                Open module <span aria-hidden="true">↗</span>
              </span>
            </motion.a>
          ))}
        </motion.section>
      </div>
    </PortalFrame>
  );
}

function DashboardSidebar({ role, go, logout, currentScreen, onNavigate }) {
  const admin = role === 'admin';
  const links = admin
    ? [
        { label: 'Dashboard', target: 'admin/dashboard', icon: 'dashboard' },
        { label: 'Student Management', target: 'admin/module/students', icon: 'students' },
        { label: 'Attendance Management', target: 'admin/module/attendance', icon: 'attendance' },
        { label: 'Campus Events', target: 'admin/module/events', icon: 'events' },
        { label: 'Exam & Results', target: 'admin/module/exams', icon: 'exams' },
        { label: 'Library Management', target: 'admin/module/library', icon: 'library' },
        { label: 'Notices', target: 'admin/module/notices', icon: 'notices' },
        { label: 'Reports & Export', target: 'admin/reports', icon: 'reports' },
      ]
    : [
        { label: 'Dashboard', target: 'student/dashboard', icon: 'dashboard' },
        { label: 'My Profile', target: 'student/profile', icon: 'profile' },
        { label: 'Student Details', target: 'student/module/students', icon: 'students' },
        { label: 'My Attendance', target: 'student/module/attendance', icon: 'attendance' },
        { label: 'Campus Events', target: 'student/module/events', icon: 'events' },
        { label: 'Exam & Results', target: 'student/module/exams', icon: 'exams' },
        { label: 'Library', target: 'student/module/library', icon: 'library' },
        { label: 'Notices', target: 'student/module/notices', icon: 'notices' },
      ];
  links.push({ label: 'Logout', target: 'logout', icon: 'logout' });

  return (
    <aside className="dashboard-sidebar">
      <BrandLogo light className="dashboard-sidebar-logo" />
      <span className="section-kicker">{admin ? 'ADMIN' : 'STUDENT'} WORKSPACE</span>
      <nav aria-label={`${admin ? 'Admin' : 'Student'} navigation`}>
        {links.map((link) => {
          const isActive = currentScreen === link.target;
          return (
            <a
              href={link.icon === 'logout' ? '#/' : `#/${link.target}`}
              key={link.target}
              className={isActive ? 'is-active' : ''}
              aria-current={isActive ? 'page' : undefined}
              onClick={(event) => {
                event.preventDefault();
                onNavigate?.();
                if (link.icon === 'logout') logout?.();
                else go(link.target);
              }}
            >
              {link.icon === 'dashboard' ? (
                <LayoutDashboard />
              ) : link.icon === 'profile' ? (
                <UserRound />
              ) : link.icon === 'reports' ? (
                <FileText />
              ) : link.icon === 'logout' ? (
                <LogOut />
              ) : (
                <ModuleIcon slug={link.icon} />
              )}
              <span>{link.label}</span>
            </a>
          );
        })}
      </nav>
      <div className="dashboard-sidebar-note">
        <FeatureIcon name="secure" />
        <span>Secure role-based access</span>
      </div>
    </aside>
  );
}

function StudentIdentitySummary({ profile, go }) {
  const values = profile?.values || {};
  const details = [
    ['Student ID', values.prn_number || (profile?.id ? `Record #${profile.id}` : '')],
    ['Roll Number', values.student_id],
    ['Department', values.course],
    ['Academic Year', values.academic_year],
    ['Year & Division', [values.year, values.division].filter(Boolean).join(' · ')],
    ['Email', values.email],
  ].filter(([, value]) => value);

  return (
    <section className="student-identity-summary" aria-label="Student profile summary">
      <div className="cms-identity-head">
        <div>
          <span className="section-kicker">YOUR PROFILE</span>
          <h2>Student information</h2>
        </div>
        {go && (
          <button type="button" className="table-tool-button" onClick={() => go('student/profile')}>
            <Pencil size={14} /> Edit contact info
          </button>
        )}
      </div>
      <dl>
        {details.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function DashboardInsights({ role, go }) {
  const isAdmin = role === 'admin';
  const reduceMotion = useReducedMotion();
  const [result, setResult] = useState({ ready: false, metrics: [], chart: [], recentActivity: [] });
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let current = true;
    const loadAdmin = async () => {
      const overview = await api('/api/admin/overview/');
      return {
        ready: true,
        metrics: [
          { label: 'Total Students', value: overview.metrics.students, icon: 'student', slug: 'students' },
          { label: 'Total Books', value: overview.metrics.books, icon: 'library', slug: 'library' },
          { label: 'Available Books', value: overview.metrics.available_books, icon: 'library', slug: 'library' },
          { label: 'Issued Books', value: overview.metrics.issued_books, icon: 'library', slug: 'library' },
          { label: 'Total Events', value: overview.metrics.events, icon: 'events', slug: 'events' },
          { label: 'Total Examinations', value: overview.metrics.exams, icon: 'exams', slug: 'exams' },
          { label: 'Upcoming Events', value: overview.metrics.upcoming_events, icon: 'events', slug: 'events' },
        ],
        chart: overview.chart,
        recentActivity: overview.recent_activity || [],
      };
    };
    const loadStudent = async () => {
      const slugs = ['attendance', 'events', 'exams', 'library'];
      const entries = await Promise.all(slugs.map(async (slug) => [slug, await api(moduleUrl(role, slug))]));
      const data = Object.fromEntries(entries);
      const metrics = [
        { label: 'Overall attendance', value: data.attendance?.overall, unit: '%', decimals: 1, icon: 'attendance', slug: 'attendance' },
        { label: 'Open events', value: data.events?.items?.filter((item) => item.registration_open).length, icon: 'events', slug: 'events' },
        { label: 'Exam schedules', value: data.exams?.schedules?.length, icon: 'exams', slug: 'exams' },
        { label: 'Active loans', value: data.library?.loans?.filter((item) => !item.returned).length, icon: 'library', slug: 'library' },
      ];
      return {
        ready: true,
        metrics,
        chart: (data.attendance?.items || []).map((item) => ({
          label: item.subject,
          value: Number(item.percentage) || 0,
          unit: '%',
        })),
        recentActivity: [],
      };
    };

    (isAdmin ? loadAdmin() : loadStudent())
      .then((nextResult) => {
        if (!current) return;
        setLoadError('');
        setResult(nextResult);
      })
      .catch((error) => {
        if (!current) return;
        setLoadError(error.message);
        setResult({ ready: true, metrics: [], chart: [], recentActivity: [] });
      });
    return () => {
      current = false;
    };
  }, [role, isAdmin]);

  const max = isAdmin ? Math.max(1, ...result.chart.map((item) => Number(item.value) || 0)) : 100;

  return (
    <section className={`dashboard-insights ${isAdmin ? 'is-admin' : ''}`} aria-label="Campus overview">
      {loadError && (
        <p className="portal-error" role="alert">
          Campus overview could not be loaded: {loadError}
        </p>
      )}
      <div className="overview-stat-grid">
        {result.metrics.map((item) => (
          <a
            className="overview-stat"
            key={item.label}
            href={`#/${role}/module/${item.slug}`}
            onClick={(event) => {
              event.preventDefault();
              go(`${role}/module/${item.slug}`);
            }}
          >
            <span className="overview-stat-icon">
              <ModuleIcon slug={item.slug} />
            </span>
            <span className="overview-stat-label">{item.label}</span>
            <strong>
              {result.ready && item.value !== undefined ? (
                <AnimatedMetric value={item.value} decimals={item.decimals || 0} />
              ) : result.ready ? (
                '—'
              ) : (
                '…'
              )}
              {result.ready && item.value !== undefined ? item.unit || '' : ''}
            </strong>
          </a>
        ))}
      </div>

      <motion.section
        className="overview-chart"
        initial={reduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.35, delay: reduceMotion ? 0 : 0.12 }}
      >
        <div className="overview-chart-heading">
          <div>
            <span className="section-kicker">{isAdmin ? 'RECORDS AT A GLANCE' : 'YOUR ACADEMIC SNAPSHOT'}</span>
            <h2>{isAdmin ? 'Attendance & examination overview' : 'Attendance by subject'}</h2>
          </div>
          <span className="overview-chart-note">
            {isAdmin ? 'Calculated from saved campus records' : 'Based on recorded lectures'}
          </span>
        </div>
        {result.chart.length ? (
          <div className="overview-bars">
            {result.chart.slice(0, isAdmin ? 4 : 5).map((item, index) => (
              <div className="overview-bar-row" key={item.label}>
                <div className="overview-bar-label">
                  <span>{item.label}</span>
                  <strong>
                    {item.value ?? '—'}
                    {item.unit || ''}
                  </strong>
                </div>
                <div className="overview-bar-track">
                  <motion.i
                    initial={reduceMotion ? false : { width: 0 }}
                    animate={{ width: `${Math.max(0, Math.min(100, ((Number(item.value) || 0) / max) * 100))}%` }}
                    transition={{ duration: reduceMotion ? 0 : 0.65, delay: reduceMotion ? 0 : 0.08 + index * 0.07, ease: [0.22, 0.7, 0.2, 1] }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="overview-chart-empty">
            {result.ready ? 'Recorded data will appear here when available.' : 'Loading your campus records…'}
          </p>
        )}
      </motion.section>

      {isAdmin && (
        <section className="overview-activity">
          <div className="module-records-heading">
            <div>
              <span className="section-kicker">LATEST SAVED RECORDS</span>
              <h2>Recent activity</h2>
            </div>
          </div>
          <DataTable
            columns={[
              { key: 'date', label: 'Date' },
              { key: 'module', label: 'Module' },
              { key: 'description', label: 'Activity' },
            ]}
            rows={result.recentActivity}
            empty="No recent attendance, event registration, or result records are available."
            searchPlaceholder="Search recent activity"
          />
        </section>
      )}
    </section>
  );
}

function AnimatedMetric({ value, decimals = 0 }) {
  const reduceMotion = useReducedMotion();
  const count = useMotionValue(0);
  const rounded = useTransform(count, (current) =>
    decimals ? Number(current).toFixed(decimals) : Math.round(current).toLocaleString(),
  );
  useEffect(() => {
    if (reduceMotion) {
      count.set(Number(value) || 0);
      return undefined;
    }
    const controls = animate(count, Number(value) || 0, { duration: 0.85, ease: [0.22, 0.72, 0.22, 1] });
    return () => controls.stop();
  }, [count, value, reduceMotion, decimals]);
  return <motion.span>{rounded}</motion.span>;
}

function PortalFrame({ session, go, logout, admin, children, pageTitle = 'Dashboard', fullPage = false, hideNavigation = false, currentScreen = '' }) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const profileRef = useRef(null);
  const reduceMotion = useReducedMotion();
  const hasNotices = session.modules.some((module) => module.slug === 'notices');
  const initials = session.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  useEffect(() => {
    if (!profileOpen) return undefined;
    const closeOutside = (event) => {
      if (!profileRef.current?.contains(event.target)) setProfileOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setProfileOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [profileOpen]);

  const navigate = (destination) => {
    setProfileOpen(false);
    setSidebarOpen(false);
    go(destination);
  };

  return (
    <div className={`portal-page dashboard-page ${admin ? 'admin-dashboard' : ''} ${fullPage ? 'module-page-shell' : ''} ${hideNavigation ? 'is-immersive-module' : ''}`}>
      {!hideNavigation && (
      <header className={`portal-header dashboard-topbar ${fullPage ? 'module-page-topbar' : ''}`}>
        <div className="cms-topbar-left">
          <button
            type="button"
            className="cms-sidebar-toggle"
            aria-label={sidebarOpen ? 'Close workspace menu' : 'Open workspace menu'}
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
          <a
            className="portal-brand"
            href="#/"
            aria-label="Campus Management System home"
            onClick={(e) => {
              e.preventDefault();
              go('home');
            }}
          >
            <BrandLogo className="portal-brand-logo" />
          </a>
        </div>

        <nav className={`dashboard-topbar-context ${fullPage ? 'module-page-context' : ''}`} aria-label="Breadcrumb">
          {fullPage ? (
            <>
              <span>Dashboard</span>
              <ChevronRight aria-hidden="true" />
              <strong>{pageTitle}</strong>
              <motion.button
                className="module-header-back"
                type="button"
                onClick={() => navigate(`${session.role}/dashboard`)}
                whileHover={reduceMotion ? undefined : { x: -2 }}
                whileTap={reduceMotion ? undefined : { scale: 0.97 }}
              >
                <ChevronLeft size={16} />
                Back to Dashboard
              </motion.button>
            </>
          ) : (
            <>
              <span>{admin ? 'Admin' : 'Student'} workspace</span>
              <ChevronRight aria-hidden="true" />
              <strong>{pageTitle}</strong>
            </>
          )}
        </nav>

        <div className="dashboard-nav-actions">
          {hasNotices && (
            <motion.button
              className="dashboard-notice-button"
              type="button"
              aria-label="Open notices"
              title="Notices"
              onClick={() => navigate(`${session.role}/module/notices`)}
              whileHover={reduceMotion ? undefined : { y: -1 }}
              whileTap={reduceMotion ? undefined : { scale: 0.96 }}
            >
              <FeatureIcon name="bell" />
            </motion.button>
          )}
          <div className="dashboard-profile" ref={profileRef}>
            <motion.button
              className="dashboard-profile-trigger"
              type="button"
              aria-haspopup="menu"
              aria-expanded={profileOpen}
              onClick={() => setProfileOpen((open) => !open)}
              whileHover={reduceMotion ? undefined : { y: -1 }}
              whileTap={reduceMotion ? undefined : { scale: 0.98 }}
            >
              <span className="dashboard-profile-avatar" aria-hidden="true">{initials}</span>
              <span className="dashboard-profile-meta">
                <strong>{session.name}</strong>
                <small>{admin ? 'Administrator' : 'Student'}</small>
              </span>
              <motion.span
                className="dashboard-profile-chevron"
                animate={{ rotate: profileOpen ? 180 : 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.16 }}
              >
                <ChevronDown />
              </motion.span>
            </motion.button>

            <AnimatePresence initial={false}>
              {profileOpen && (
                <motion.div
                  className="dashboard-profile-menu"
                  role="menu"
                  aria-label={`${admin ? 'Admin' : 'Student'} account menu`}
                  initial={reduceMotion ? false : { opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduceMotion ? {} : { opacity: 0, y: -5, scale: 0.98 }}
                  transition={{ duration: reduceMotion ? 0 : 0.16, ease: 'easeOut' }}
                >
                  <div className="dashboard-profile-menu-heading">
                    <span className="dashboard-profile-avatar" aria-hidden="true">{initials}</span>
                    <span>
                      <strong>{session.name}</strong>
                      <small>{admin ? 'Administrator account' : 'Student account'}</small>
                    </span>
                  </div>
                  {!admin && (
                    <motion.button role="menuitem" type="button" onClick={() => navigate('student/profile')} whileHover={reduceMotion ? undefined : { x: 2 }}>
                      <FeatureIcon name="user" /> My profile
                    </motion.button>
                  )}
                  <motion.button role="menuitem" type="button" onClick={() => navigate(`${session.role}/dashboard`)} whileHover={reduceMotion ? undefined : { x: 2 }}>
                    <FeatureIcon name="layout" /> {admin ? 'Admin dashboard' : 'Student dashboard'}
                  </motion.button>
                  <div className="dashboard-profile-menu-divider" />
                  <motion.button
                    className="is-logout"
                    role="menuitem"
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      logout();
                    }}
                    whileHover={reduceMotion ? undefined : { x: 2 }}
                  >
                    <FeatureIcon name="secure" /> Log out
                  </motion.button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>
      )}

      <div className={`portal-workspace ${sidebarOpen ? 'is-sidebar-open' : ''}`}>
        {!hideNavigation && (
          <div className={`cms-sidebar-wrap ${sidebarOpen ? 'is-open' : ''}`}>
            <DashboardSidebar
              role={session.role}
              go={go}
              logout={logout}
              currentScreen={currentScreen}
              onNavigate={() => setSidebarOpen(false)}
            />
          </div>
        )}
        <div className="cms-workspace-main">{children}</div>
      </div>
    </div>
  );
}

function ImmersivePageToolbar({ session, role, go }) {
  const isAdmin = role === 'admin';
  const initials = session.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  return (
    <div className="module-command-bar">
      <button type="button" className="module-return-button" onClick={() => go(`${role}/dashboard`)}>
        <ChevronLeft size={17} /> Back to dashboard
      </button>
      <div className="module-command-identity">
        <span>{isAdmin ? 'ADMINISTRATOR WORKSPACE' : 'STUDENT WORKSPACE'}</span>
        <div className="module-user-chip">
          <span className="module-user-avatar" aria-hidden="true">{initials}</span>
          <span className="module-user-meta">
            <strong>{session.name}</strong>
            <small>{isAdmin ? 'Administrator' : 'Student'}</small>
          </span>
        </div>
      </div>
    </div>
  );
}

function Field({ field, value = '', onChange, error, disabled = false }) {
  const id = `field-${field.name}`;
  const [showPassword, setShowPassword] = useState(false);
  const passwordInputRef = useRef(null);
  const [localValue, setLocalValue] = useState(value ?? (field.type === 'checkbox' ? false : ''));
  const isControlled = typeof onChange === 'function';
  const currentValue = isControlled ? (value ?? (field.type === 'checkbox' ? false : '')) : localValue;
  const type =
    field.type === 'number'
      ? 'number'
      : field.type === 'date'
        ? 'date'
        : field.type === 'time'
          ? 'time'
          : field.type === 'datetime-local'
            ? 'datetime-local'
            : 'text';

  const common = {
    id,
    name: field.name,
    required: field.required,
    value: currentValue,
    disabled,
    placeholder: field.placeholder,
    autoComplete: field.autoComplete,
    onChange: (e) => {
      const nextValue = field.type === 'checkbox' ? e.target.checked : e.target.value;
      if (!isControlled) setLocalValue(nextValue);
      onChange?.(field.name, nextValue);
    },
  };

  return (
    <div className={`react-field ${field.icon ? 'react-field-has-icon' : ''}`}>
      <label htmlFor={id}>
        {field.label}
        {field.required ? ' *' : ''}
      </label>
      {field.type === 'select' ? (
        <select {...common}>
          <option value="">Select {field.label.toLowerCase()}</option>
          {(field.choices || []).map((choice) => (
            <option value={choice.value} key={choice.value}>
              {choice.label}
            </option>
          ))}
        </select>
      ) : field.type === 'textarea' ? (
        <textarea {...common} rows="3" />
      ) : field.type === 'checkbox' ? (
        <input {...common} type="checkbox" checked={Boolean(currentValue)} value="on" />
      ) : field.type === 'password' ? (
        <span className="field-control">
          <FeatureIcon name={field.icon || 'secure'} className="field-leading-icon" />
          <span className="react-password-wrap">
            <input
              {...common}
              ref={passwordInputRef}
              className="react-password-input"
              type="password"
              autoComplete={field.autoComplete || 'current-password'}
            />
            <button
              className="password-toggle"
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              onClick={() => {
                const nextVisible = !showPassword;
                if (passwordInputRef.current) passwordInputRef.current.type = nextVisible ? 'text' : 'password';
                setShowPassword(nextVisible);
              }}
            >
              <FeatureIcon name="eye" />
            </button>
          </span>
        </span>
      ) : (
        <span className={`field-control ${field.icon ? 'has-leading-icon' : ''}`}>
          {field.icon && <FeatureIcon name={field.icon} className="field-leading-icon" />}
          <input {...common} type={type} step={field.type === 'number' ? 'any' : undefined} />
        </span>
      )}
      {field.help_text && <small>{field.help_text}</small>}
      {error && <small className="field-error">{error}</small>}
    </div>
  );
}

function StudentProfilePage({ session, go, logout, setNotice, notice, currentScreen }) {
  const reduceMotion = useReducedMotion();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setData(await api(moduleUrl('student', 'students')));
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const save = async (event) => {
    event.preventDefault();
    setWorking(true);
    setError('');
    const body = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await api(moduleUrl('student', 'students'), { method: 'POST', body: JSON.stringify(body) });
      setNotice('Your contact details were updated.');
      await load();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setWorking(false);
    }
  };

  const values = data?.profile?.values || {};
  const details = [
    ['Student Name', values.name],
    ['Student ID (PRN)', values.prn_number || `Record #${data?.profile?.id ?? '—'}`],
    ['Roll Number', values.student_id],
    ['Department', values.course],
    ['Academic Year', values.academic_year],
    ['Year', values.year],
    ['Division', values.division],
    ['Email', values.email],
    ['Contact Number', values.mobile],
    ['Admission Date', values.admission_date],
    ['Address', values.address],
  ];

  return (
    <PortalFrame session={session} go={go} logout={logout} admin={false} pageTitle="My Profile" fullPage hideNavigation currentScreen={currentScreen}>
      <motion.main
        className="module-main module-full-page-content student-profile-page"
        initial={reduceMotion ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.44, ease: [0.22, 0.72, 0.2, 1] }}
      >
        <ImmersivePageToolbar session={session} role="student" go={go} />
        <section className="module-heading">
          <span className="dashboard-tile-icon module-heading-icon">
            <ModuleIcon slug="students" />
          </span>
          <div>
            <span className="section-kicker">YOUR CAMPUS PROFILE</span>
            <h1 className="portal-title">My Profile</h1>
            <p>Review your academic record and update your permitted contact details.</p>
          </div>
        </section>

        {notice && <p className="portal-success" role="status">{notice}</p>}
        {error && <p className="portal-error" role="alert">{error}</p>}
        {loading && <div className="module-empty" role="status">Loading your profile…</div>}

        {data && (
          <>
            <section className="module-records">
              <div className="module-records-heading">
                <div>
                  <span className="section-kicker">PERSONAL &amp; ACADEMIC DETAILS</span>
                  <h2>Student information</h2>
                </div>
                <span className="record-count">{data.profile_completion}% profile complete</span>
              </div>
              <dl className="profile-details-grid">
                {details
                  .filter(([, value]) => value)
                  .map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
              </dl>
            </section>

            <section className="module-form-card">
              <h2>Edit permitted contact details</h2>
              <p className="profile-edit-note">
                Student ID, roll number, department, year, and division are maintained by campus administration.
              </p>
              <DataForm
                fields={data.fields}
                initial={values}
                onSubmit={save}
                working={working}
                submit="Save contact details"
              />
            </section>
          </>
        )}
      </motion.main>
    </PortalFrame>
  );
}

function AdminReportsPage({ session, go, logout, currentScreen }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all(['students', 'attendance', 'events', 'exams', 'library'].map(async (slug) => [slug, await api(moduleUrl('admin', slug))]))
      .then((entries) => {
        if (active) setData(Object.fromEntries(entries));
      })
      .catch((loadError) => {
        if (active) setError(loadError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const attendanceColumns = [
    { key: 'date', label: 'Attendance Date' },
    { key: 'student_name', label: 'Student Name' },
    { key: 'student_roll_number', label: 'Roll Number' },
    { key: 'division', label: 'Division' },
    { key: 'subject', label: 'Subject' },
    { key: 'status', label: 'Present / Absent' },
  ];

  return (
    <PortalFrame session={session} go={go} logout={logout} admin pageTitle="Reports" fullPage currentScreen={currentScreen}>
      <main className="module-main module-full-page-content reports-page">
        <section className="module-heading">
          <span className="dashboard-tile-icon module-heading-icon">
            <FileText />
          </span>
          <div>
            <span className="section-kicker">CAMPUS REPORTING</span>
            <h1 className="portal-title">Reports</h1>
            <p>Search, filter, export to CSV, or print reports from current campus records.</p>
          </div>
          <button className="button button-light report-print-button" onClick={() => window.print()}>
            <Printer size={16} /> Print reports
          </button>
        </section>

        {error && <p className="portal-error" role="alert">Reports could not be loaded: {error}</p>}
        {loading && <div className="module-empty" role="status">Loading reports from campus records…</div>}

        {data && (
          <>
            <ReportSection
              title="Student Reports"
              rows={data.students.items}
              columns={[
                { key: 'id', label: 'Record ID' },
                { key: 'prn_number', label: 'Student ID' },
                { key: 'name', label: 'Full Name' },
                { key: 'student_id', label: 'Roll Number' },
                { key: 'course', label: 'Department' },
                { key: 'academic_year', label: 'Academic Year' },
                { key: 'year', label: 'Year' },
                { key: 'division', label: 'Division' },
                { key: 'email', label: 'Email' },
                { key: 'mobile', label: 'Contact Number' },
                { key: 'admission_date', label: 'Admission Date' },
                { key: 'address', label: 'Address' },
              ]}
              fileName="student-reports.csv"
            />
            <ReportSection title="Attendance Reports" rows={data.attendance.items} columns={attendanceColumns} fileName="attendance-reports.csv" />
            <ReportSection
              title="Event Reports"
              rows={data.events.items}
              columns={[
                { key: 'id', label: 'Event ID' },
                { key: 'title', label: 'Event Name' },
                { key: 'category', label: 'Category' },
                { key: 'event_date', label: 'Event Date' },
                { key: 'event_time', label: 'Start Time' },
                { key: 'end_time', label: 'End Time' },
                { key: 'location', label: 'Venue' },
                { key: 'organizer', label: 'Organizer' },
                { key: 'faculty_coordinator', label: 'Faculty Coordinator' },
                { key: 'participants', label: 'Registered Participants' },
                { key: 'max_participants', label: 'Maximum Participants' },
                { key: 'event_status', label: 'Status' },
              ]}
              fileName="event-reports.csv"
            />
            <ReportSection
              title="Examination Schedule"
              rows={data.exams.items}
              columns={[
                { key: 'id', label: 'Exam ID' },
                { key: 'exam_name', label: 'Examination' },
                { key: 'exam_type', label: 'Exam Type' },
                { key: 'academic_year', label: 'Academic Year' },
                { key: 'semester', label: 'Academic Term' },
                { key: 'subject', label: 'Subject' },
                { key: 'exam_date', label: 'Exam Date' },
                { key: 'exam_time', label: 'Time' },
                { key: 'max_marks', label: 'Maximum Marks' },
                { key: 'venue', label: 'Venue' },
                { key: 'published', label: 'Published' },
              ]}
              fileName="examination-schedule.csv"
            />
            <ReportSection
              title="Examination Results"
              rows={data.exams.result_items}
              columns={[
                { key: 'id', label: 'Result ID' },
                { key: 'student', label: 'Student' },
                { key: 'exam_name', label: 'Exam Name' },
                { key: 'exam_type', label: 'Exam Type' },
                { key: 'academic_year', label: 'Academic Year' },
                { key: 'subject', label: 'Subject' },
                { key: 'marks_obtained', label: 'Marks' },
                { key: 'max_marks', label: 'Total Marks' },
                { key: 'grade', label: 'Grade' },
                { key: 'result_date', label: 'Result Date' },
                { key: 'published', label: 'Published' },
              ]}
              fileName="examination-results.csv"
            />
            <ReportSection
              title="Library Inventory"
              rows={data.library.items}
              columns={[
                { key: 'book_id', label: 'Book ID' },
                { key: 'title', label: 'Book Name' },
                { key: 'author', label: 'Author' },
                { key: 'isbn', label: 'ISBN' },
                { key: 'category', label: 'Category' },
                { key: 'publisher', label: 'Publisher' },
                { key: 'publication_year', label: 'Publication Year' },
                { key: 'total_copies', label: 'Total Copies' },
                { key: 'available_copies', label: 'Available Copies' },
                { key: 'shelf_number', label: 'Shelf Number' },
                { key: 'book_status', label: 'Status' },
              ]}
              fileName="library-inventory.csv"
            />
            <ReportSection
              title="Library Loans"
              rows={data.library.loans}
              columns={[
                { key: 'student_id', label: 'Student ID' },
                { key: 'student_name', label: 'Student Name' },
                { key: 'book_id', label: 'Book ID' },
                { key: 'book_title', label: 'Book' },
                { key: 'issued', label: 'Issue Date' },
                { key: 'due', label: 'Due Date' },
                { key: 'return_date', label: 'Return Date' },
                { key: 'status', label: 'Issue Status' },
              ]}
              fileName="library-loans.csv"
            />
          </>
        )}
      </main>
    </PortalFrame>
  );
}

function ReportSection({ title, rows, columns, fileName }) {
  return (
    <section className="module-records report-section">
      <div className="module-records-heading">
        <h2>{title}</h2>
        <button className="table-tool-button" type="button" onClick={() => downloadCsv(fileName, columns, rows)}>
          <Download size={15} /> Export CSV
        </button>
      </div>
      <DataTable
        columns={columns}
        rows={rows || []}
        empty="No matching records are available."
        searchPlaceholder={`Search ${title.toLowerCase()}`}
      />
    </section>
  );
}

function ModulePage({ role, slug, session, go, logout, setNotice, notice, currentScreen }) {
  const reduceMotion = useReducedMotion();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [working, setWorking] = useState(false);
  const [search, setSearch] = useState('');
  const [tableRevision, setTableRevision] = useState(0);
  const [registrations, setRegistrations] = useState(null);
  const [studentDetail, setStudentDetail] = useState(null);
  const [eventDetail, setEventDetail] = useState(null);
  const [noticeFilter, setNoticeFilter] = useState('all');
  const [noticeQuery, setNoticeQuery] = useState('');

  const load = async (query = '') => {
    setLoading(true);
    setError('');
    try {
      setData(await api(moduleUrl(role, slug) + (query ? `?q=${encodeURIComponent(query)}` : '')));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setData(null);
    setEditing(null);
    setRegistrations(null);
    setStudentDetail(null);
    setEventDetail(null);
    setSearch('');
    setNoticeFilter('all');
    setNoticeQuery('');
    setError('');
    load();
  }, [role, slug]);

  const save = async (event, endpoint, method = 'POST') => {
    event.preventDefault();
    setWorking(true);
    setError('');
    const body = Object.fromEntries(new FormData(event.currentTarget));
    for (const f of editing?.fields || []) {
      if (f.type === 'checkbox' && !Object.hasOwn(body, f.name)) body[f.name] = false;
    }
    const creatingStudent = role === 'admin' && slug === 'students' && method === 'POST' && endpoint === moduleUrl(role, slug);
    try {
      await api(endpoint, { method, body: JSON.stringify(body) });
      setEditing(null);
      setTableRevision((revision) => revision + 1);
      if (creatingStudent) {
        setSearch('');
        setNotice('Student saved and displayed in the table.');
        await load('');
      } else {
        setNotice('Changes saved successfully.');
        await load(search);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setWorking(false);
    }
  };

  const remove = async (endpoint, label = 'this record') => {
    if (!confirm(`Delete ${label}? This cannot be undone.`)) return;
    setWorking(true);
    setError('');
    try {
      await api(endpoint, { method: 'DELETE' });
      setTableRevision((revision) => revision + 1);
      setNotice(`${label} deleted successfully.`);
      await load(search);
    } catch (e) {
      setError(e.message);
    } finally {
      setWorking(false);
    }
  };

  const action = async (name, pk, body = {}) => {
    const targetSlug = name === 'student-report' ? 'students' : slug;
    const targetAction = ['student-report', 'event-detail'].includes(name) ? 'detail' : name;
    const readOnly = ['registrations', 'detail', 'student-report', 'event-detail'].includes(name);
    setWorking(true);
    setError('');
    try {
      const result = await api(`/api/${role}/modules/${targetSlug}/${targetAction}/${pk ? `${pk}/` : ''}`, {
        method: readOnly ? 'GET' : 'POST',
        ...(readOnly ? {} : { body: JSON.stringify(body) }),
      });
      if (name === 'registrations') setRegistrations(result);
      else if (name === 'event-detail') setEventDetail(result);
      else if (['detail', 'student-report'].includes(name)) setStudentDetail(result);
      else {
        const messages = {
          register: 'You are registered for this event.',
          'delete-registration': 'Event registration removed.',
          issue: 'Book issued successfully.',
          return: 'Book return recorded successfully.',
        };
        setNotice(messages[name] || 'Changes saved successfully.');
        await load(search);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setWorking(false);
    }
  };

  const admin = role === 'admin';
  const title =
    data?.module?.title ||
    {
      students: 'Student Details',
      attendance: 'Attendance',
      events: 'Campus Events',
      exams: 'Exam & Results',
      library: 'Library',
      notices: 'Notices',
    }[slug];

  const studentResultStats = (() => {
    if (!(data && slug === 'exams' && role === 'student')) return null;
    const results = data.results || [];
    const avg = results.length
      ? (results.reduce((sum, r) => sum + (Number(r.percentage) || 0), 0) / results.length).toFixed(1)
      : '0.0';
    return { schedules: (data.schedules || []).length, results: results.length, average: avg };
  })();

  const filteredStudentNotices =
    data && slug === 'notices' && role === 'student'
      ? (data.items || []).filter((n) => {
          if (noticeFilter === 'important' && !n.important) return false;
          if (noticeQuery && !`${n.title} ${n.message}`.toLowerCase().includes(noticeQuery.toLowerCase())) return false;
          return true;
        })
      : [];

  return (
    <PortalFrame session={session} go={go} logout={logout} admin={admin} pageTitle={title} fullPage hideNavigation currentScreen={currentScreen}>
      <motion.main
        className={`module-main module-full-page-content module-${slug}`}
        initial={reduceMotion ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.44, ease: [0.22, 0.72, 0.2, 1] }}
      >
        <ImmersivePageToolbar session={session} role={role} go={go} />

        <section className="module-heading">
          <div className="module-heading-content">
            <span className="dashboard-tile-icon module-heading-icon">
              <ModuleIcon slug={slug} />
            </span>
            <div className="module-heading-copy">
              <span className="section-kicker">{admin ? 'CAMPUS MANAGEMENT' : 'YOUR CAMPUS SPACE'}</span>
              <h1 className="portal-title">{title}</h1>
              {data?.module?.description && <p>{data.module.description}</p>}
            </div>
          </div>
        </section>

        {notice && <p className="portal-success" role="status">{notice}</p>}
        {error && <p className="portal-error" role="alert">{error}</p>}
        {loading && <div className="module-empty" role="status">Loading campus records…</div>}

        {data && slug === 'students' && admin && (
          <form
            className="module-search"
            onSubmit={(e) => {
              e.preventDefault();
              load(search);
            }}
          >
            <label htmlFor="student-search">Search by name, roll number or PRN</label>
            <div>
              <input
                id="student-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search students by name, roll number, or PRN"
              />
              <button className="button button-light">Search</button>
              {search && (
                <button
                  type="button"
                  className="button button-light"
                  onClick={() => {
                    setSearch('');
                    load('');
                  }}
                >
                  Clear
                </button>
              )}
            </div>
          </form>
        )}

        {data && slug === 'students' && role === 'student' && (
          <>
            <section className="student-profile-hero module-records">
              <span className="dashboard-tile-icon">
                <GraduationCap size={24} />
              </span>
              <div>
                <span className="dashboard-label">STUDENT IDENTITY</span>
                <h2>{data.profile.values.name}</h2>
                <p>
                  {data.profile.values.prn_number || `Record #${data.profile.id}`} · Roll {data.profile.values.student_id}
                  {data.profile.values.course ? ` · ${data.profile.values.course}` : ''}
                </p>
              </div>
              <div className="profile-hero-progress" title="Profile completion">
                <span>{data.profile_completion}%</span>
                <small>Complete</small>
              </div>
            </section>

            <section className="module-records">
              <div className="module-records-heading">
                <div>
                  <span className="section-kicker">AUTHORIZED STUDENT INFORMATION</span>
                  <h2>Your student record</h2>
                </div>
                <button className="table-tool-button" onClick={() => go('student/profile')}>
                  <Pencil size={15} /> Edit contact details
                </button>
              </div>
              <dl className="profile-details-grid">
                {[
                  ['Student Name', data.profile.values.name],
                  ['Student ID (PRN)', data.profile.values.prn_number || `Record #${data.profile.id}`],
                  ['Roll Number', data.profile.values.student_id],
                  ['Department', data.profile.values.course],
                  ['Academic Year', data.profile.values.academic_year],
                  ['Year', data.profile.values.year],
                  ['Division', data.profile.values.division],
                  ['Email', data.profile.values.email],
                  ['Contact Number', data.profile.values.mobile],
                  ['Admission Date', data.profile.values.admission_date],
                  ['Address', data.profile.values.address],
                ]
                  .filter(([, value]) => value)
                  .map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
              </dl>
            </section>
          </>
        )}

        {data && slug === 'attendance' && role === 'student' && (
          <>
            <section className="attendance-summary">
              <div className="attendance-score">
                <span className="dashboard-label">OVERALL ATTENDANCE</span>
                <strong>
                  {data.overall}
                  <small>%</small>
                </strong>
              </div>
              <div className="attendance-summary-copy">
                <span className="section-kicker">TERM SNAPSHOT</span>
                <p>Calculated from your recorded lectures across {data.items.length} subject{data.items.length === 1 ? '' : 's'}.</p>
              </div>
              <div className="attendance-score-ring" style={{ '--attendance-value': `${data.overall}%` }}>
                <span>{data.overall}%</span>
              </div>
            </section>

            <section className="module-records subject-attendance-list">
              <h2>Subject-wise attendance</h2>
              <DataTable
                columns={[
                  { key: 'subject_code', label: 'Subject Code' },
                  { key: 'subject_name', label: 'Subject Name' },
                  { key: 'total', label: 'Total Lectures' },
                  { key: 'present', label: 'Attended Lectures' },
                  { key: 'absent', label: 'Absent Lectures' },
                  {
                    key: 'percentage',
                    label: 'Attendance %',
                    render: (row) => (
                      <span className="attendance-cell">
                        <span className="attendance-cell-track" aria-hidden="true">
                          <i style={{ width: `${Math.max(0, Math.min(100, Number(row.percentage) || 0))}%` }} />
                        </span>
                        <strong className={Number(row.percentage) >= 75 ? 'is-on-track' : 'is-below-target'}>{row.percentage}%</strong>
                      </span>
                    ),
                  },
                ]}
                rows={data.items}
                empty="Attendance will appear after your instructors record lectures."
                searchPlaceholder="Search subjects"
              />
            </section>

            <section className="module-records">
              <h2>Date-wise attendance history</h2>
              <DataTable
                columns={[
                  { key: 'date', label: 'Date' },
                  { key: 'subject', label: 'Subject' },
                  { key: 'subject_code', label: 'Subject Code' },
                  { key: 'lecture', label: 'Lecture' },
                  { key: 'status', label: 'Attendance Status' },
                ]}
                rows={data.history || []}
                empty="No attendance history has been recorded."
                filters={[{ key: 'status', label: 'Status', options: ['present', 'absent'] }]}
                searchPlaceholder="Search lecture history"
              />
            </section>
          </>
        )}

        {data && slug === 'events' && role === 'student' && (
          <>
            <section className="module-records event-module-list">
              <div className="module-records-heading">
                <h2>Campus events</h2>
                <span className="record-count">{data.items.length} event{data.items.length === 1 ? '' : 's'}</span>
              </div>
              <DataTable
                columns={[
                  { key: 'title', label: 'Event Name' },
                  { key: 'category', label: 'Category' },
                  { key: 'date', label: 'Date' },
                  { key: 'time', label: 'Start Time' },
                  { key: 'end_time', label: 'End Time' },
                  { key: 'location', label: 'Venue' },
                  { key: 'organizer', label: 'Organizer' },
                  { key: 'faculty_coordinator', label: 'Faculty Coordinator' },
                  { key: 'registration_deadline', label: 'Registration Deadline' },
                  { key: 'max_participants', label: 'Max Capacity' },
                  { key: 'registered_participants', label: 'Registered' },
                  { key: 'event_status', label: 'Event Status' },
                  { key: 'registration_open', label: 'Registration' },
                  { key: 'registered', label: 'Your Status' },
                ]}
                rows={data.items}
                empty="No published events are available right now."
                renderActions={(event) =>
                  event.registered ? (
                    <span className="dashboard-status">Registered ✓</span>
                  ) : event.registration_open ? (
                    <button className="table-action-button" disabled={working} onClick={() => action('register', event.id)}>
                      <Plus size={14} /> Register
                    </button>
                  ) : (
                    <span className="status-badge is-muted">Closed</span>
                  )
                }
                searchPlaceholder="Search campus events"
                filters={[
                  { key: 'event_status', label: 'Event status', options: uniqueValues(data.items, 'event_status') },
                  { key: 'registered', label: 'Registration status', options: [true, false] },
                ]}
              />
            </section>

            <section className="module-records event-module-list">
              <div className="module-records-heading">
                <h2>Event cards</h2>
                <span className="record-count">Published events</span>
              </div>
              {data.items.length ? (
                <div className="module-record-grid">
                  {data.items.map((e) => (
                    <article className="module-record-card event-module-card" key={e.id}>
                      <span className="event-state">{e.event_status.toUpperCase()}</span>
                      <RecordValues
                        values={{
                          'Event Name': e.title,
                          Category: e.category || 'General',
                          Date: e.date,
                          'Start Time': e.time || 'To be announced',
                          'End Time': e.end_time || 'To be announced',
                          Venue: e.location || 'Main Campus',
                          Organizer: e.organizer || 'Student Affairs',
                          'Faculty Coordinator': e.faculty_coordinator || 'TBA',
                          'Registration Deadline': e.registration_deadline || 'Not specified',
                          'Maximum Participants': e.max_participants ?? 'No limit',
                          'Registered Participants': e.registered_participants,
                          Description: e.description,
                        }}
                      />
                      {e.registered ? (
                        <span className="dashboard-status">You’re registered ✓</span>
                      ) : e.registration_open ? (
                        <button className="button button-primary" disabled={working} onClick={() => action('register', e.id)}>
                          Register for event
                        </button>
                      ) : (
                        <span className="status-badge is-muted">Registration closed</span>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <Empty text="No published events are available right now." />
              )}
            </section>
          </>
        )}

        {data && slug === 'exams' && role === 'student' && (
          <>
            {studentResultStats && (
              <section className="cms-mini-stats">
                <div className="cms-mini-stat">
                  <span>Published Schedules</span>
                  <strong>{studentResultStats.schedules}</strong>
                </div>
                <div className="cms-mini-stat">
                  <span>Published Results</span>
                  <strong>{studentResultStats.results}</strong>
                </div>
                <div className="cms-mini-stat">
                  <span>Average Score</span>
                  <strong>{studentResultStats.average}%</strong>
                </div>
              </section>
            )}

            <section className="module-records exam-schedule-list">
              <h2>Examination schedule</h2>
              <DataTable
                columns={[
                  { key: 'exam_name', label: 'Examination' },
                  { key: 'exam_type', label: 'Exam Type' },
                  { key: 'academic_year', label: 'Academic Year' },
                  { key: 'semester', label: 'Academic Term' },
                  { key: 'subject', label: 'Subject' },
                  { key: 'subject_code', label: 'Subject Code' },
                  { key: 'date', label: 'Exam Date' },
                  { key: 'time', label: 'Time' },
                  { key: 'max_marks', label: 'Maximum Marks' },
                  { key: 'venue', label: 'Venue' },
                ]}
                rows={data.schedules}
                empty="No published exam schedules are available."
                searchPlaceholder="Search exam schedule"
                filters={[
                  { key: 'exam_name', label: 'Examination', options: uniqueValues(data.schedules, 'exam_name') },
                  { key: 'exam_type', label: 'Exam type', options: uniqueValues(data.schedules, 'exam_type') },
                  { key: 'academic_year', label: 'Academic year', options: uniqueValues(data.schedules, 'academic_year') },
                  { key: 'subject', label: 'Subject', options: uniqueValues(data.schedules, 'subject') },
                ]}
              />
            </section>

            <section className="module-records exam-results-list">
              <h2>Published results</h2>
              <DataTable
                columns={[
                  { key: 'exam', label: 'Exam Name' },
                  { key: 'exam_type', label: 'Exam Type' },
                  { key: 'academic_year', label: 'Academic Year' },
                  { key: 'semester', label: 'Academic Term' },
                  { key: 'subject', label: 'Subject' },
                  { key: 'marks', label: 'Obtained Marks' },
                  { key: 'max_marks', label: 'Total Marks' },
                  { key: 'percentage', label: 'Percentage' },
                  {
                    key: 'grade',
                    label: 'Grade',
                    render: (row) => (
                      <span className={`status-badge ${row.grade === 'F' ? 'is-warning' : 'is-success'}`}>
                        {row.grade}
                      </span>
                    ),
                  },
                  { key: 'date', label: 'Result Date' },
                ]}
                rows={data.results}
                empty="No published results are available."
                searchPlaceholder="Search published results"
                filters={[
                  { key: 'exam', label: 'Exam', options: uniqueValues(data.results, 'exam') },
                  { key: 'subject', label: 'Subject', options: uniqueValues(data.results, 'subject') },
                  { key: 'academic_year', label: 'Academic year', options: uniqueValues(data.results, 'academic_year') },
                ]}
              />
            </section>
          </>
        )}

        {data && slug === 'library' && role === 'student' && (
          <>
            <section className="module-records library-catalogue">
              <h2>Book catalogue</h2>
              <DataTable
                columns={[
                  { key: 'book_id', label: 'Book ID' },
                  { key: 'title', label: 'Book Name' },
                  { key: 'author', label: 'Author' },
                  { key: 'isbn', label: 'ISBN' },
                  { key: 'category', label: 'Category' },
                  { key: 'publisher', label: 'Publisher' },
                  { key: 'publication_year', label: 'Publication Year' },
                  { key: 'shelf_number', label: 'Shelf Number' },
                  { key: 'status', label: 'Book Status' },
                  { key: 'available', label: 'Available Copies' },
                  { key: 'total', label: 'Total Copies' },
                ]}
                rows={data.books}
                empty="No books are listed."
                searchPlaceholder="Search available books"
                filters={[
                  { key: 'category', label: 'Category', options: uniqueValues(data.books, 'category') },
                  { key: 'status', label: 'Availability', options: uniqueValues(data.books, 'status') },
                ]}
              />
            </section>

            <section className="module-records library-loans">
              <h2>Your issued books</h2>
              <DataTable
                columns={[
                  { key: 'student_id', label: 'Student ID' },
                  { key: 'student', label: 'Student Name' },
                  { key: 'book_id', label: 'Book ID' },
                  { key: 'title', label: 'Book Name' },
                  { key: 'author', label: 'Author' },
                  { key: 'issued', label: 'Issue Date' },
                  { key: 'due', label: 'Due Date' },
                  { key: 'return_date', label: 'Return Date' },
                  { key: 'status', label: 'Issue Status' },
                ]}
                rows={data.loans}
                empty="No book loans have been recorded."
                searchPlaceholder="Search your book records"
              />
            </section>
          </>
        )}

        {data && slug === 'notices' && role === 'student' && (
          <section className="module-records">
            <div className="module-records-heading">
              <h2>Published notices</h2>
              <div className="cms-notice-toolbar">
                <button
                  type="button"
                  className={`table-tool-button ${noticeFilter === 'all' ? 'is-selected' : ''}`}
                  onClick={() => setNoticeFilter('all')}
                >
                  All ({data.items.length})
                </button>
                <button
                  type="button"
                  className={`table-tool-button ${noticeFilter === 'important' ? 'is-selected' : ''}`}
                  onClick={() => setNoticeFilter('important')}
                >
                  Important ({data.items.filter((n) => n.important).length})
                </button>
              </div>
            </div>
            <div className="table-toolbar" style={{ marginTop: 14 }}>
              <label className="table-search">
                <Search size={16} />
                <input
                  type="search"
                  value={noticeQuery}
                  onChange={(e) => setNoticeQuery(e.target.value)}
                  placeholder="Search published notices"
                  aria-label="Search published notices"
                />
              </label>
            </div>
            {filteredStudentNotices.length ? (
              <div className="notice-list">
                {filteredStudentNotices.map((n) => (
                  <article className={`notice-card ${n.important ? 'notice-important' : ''}`} key={n.id}>
                    <div className="notice-meta">
                      {n.important && <span className="important-label">IMPORTANT</span>}
                      <time>{n.date}</time>
                    </div>
                    <h2>{n.title}</h2>
                    <p>{n.message}</p>
                  </article>
                ))}
              </div>
            ) : (
              <Empty text="No published notices match your current filter." />
            )}
          </section>
        )}

        {data && admin && slug === 'attendance' && (
          <>
            <section className="module-form-card">
              <div className="module-records-heading">
                <div>
                  <span className="section-kicker">RECORD A CLASS</span>
                  <h2>Mark attendance</h2>
                </div>
                <ClipboardCheck size={19} />
              </div>
              <AttendanceEntryForm
                key={`${data.items.length}:${data.attendance_students.length}`}
                fields={data.fields}
                students={data.attendance_students}
                onSubmit={(e) => save(e, moduleUrl(role, slug))}
                working={working}
              />
            </section>

            <section className="module-form-card">
              <h2>Add subject</h2>
              <DataForm
                fields={data.subject_fields}
                onSubmit={(e) => save(e, `/api/admin/modules/attendance/subjects/`)}
                working={working}
                submit="Save subject"
              />
            </section>
          </>
        )}

        {data && admin && slug === 'exams' && (
          <>
            <section className="module-form-card">
              <div className="module-records-heading">
                <div>
                  <span className="section-kicker">ACADEMIC CATALOGUE</span>
                  <h2>Add subject</h2>
                </div>
                <Plus size={19} />
              </div>
              <DataForm
                fields={data.subject_fields}
                onSubmit={(e) => save(e, `/api/admin/modules/exams/subjects/`)}
                working={working}
                submit="Save subject"
              />
            </section>

            <section className="module-form-card">
              <h2>Enter or publish student results</h2>
              <DataForm
                fields={data.result_fields}
                onSubmit={(e) => save(e, `/api/admin/modules/exams/results/`)}
                working={working}
                submit="Save result"
              />
            </section>
          </>
        )}

        {data && admin && slug === 'library' && (
          <>
            <section className="module-form-card">
              <h2>Issue a book to a student</h2>
              <DataForm
                fields={data.issue_fields}
                onSubmit={(e) => save(e, `/api/admin/modules/library/issue/`)}
                working={working}
                submit="Issue book"
              />
            </section>

            <section className="module-records">
              <h2>Library loans</h2>
              <DataTable
                columns={[
                  { key: 'id', label: 'Issue ID' },
                  { key: 'student_id', label: 'Student ID' },
                  { key: 'student_name', label: 'Student Name' },
                  { key: 'book_id', label: 'Book ID' },
                  { key: 'book_title', label: 'Book Name' },
                  { key: 'issued', label: 'Issue Date' },
                  { key: 'due', label: 'Due Date' },
                  { key: 'return_date', label: 'Return Date' },
                  { key: 'status', label: 'Issue Status' },
                ]}
                rows={data.loans}
                fileName="library-loans.csv"
                empty="No library loans have been recorded."
                filters={[
                  {
                    key: 'returned',
                    label: 'Loan status',
                    options: [
                      { value: 'active', label: 'Issued' },
                      { value: 'returned', label: 'Returned' },
                    ],
                  },
                ]}
                filterValue={(row, key, value) =>
                  key === 'returned' ? (value === 'returned' ? Boolean(row.returned) : !row.returned) : undefined
                }
                renderActions={(loan) =>
                  loan.returned ? (
                    <span className="status-badge is-success">Returned</span>
                  ) : (
                    <button className="table-action-button" onClick={() => action('return', loan.id)}>
                      <ClipboardCheck size={14} /> Mark returned
                    </button>
                  )
                }
              />
            </section>
          </>
        )}

        {data && admin && data.items && (
          <AdminRecords
            data={data}
            role={role}
            slug={slug}
            setEditing={setEditing}
            remove={remove}
            action={action}
            save={save}
            working={working}
            tableRevision={tableRevision}
          />
        )}

        {editing && (
          <div className="react-modal-backdrop" onClick={() => setEditing(null)}>
            <section className="react-modal module-form-card" onClick={(e) => e.stopPropagation()}>
              <button className="modal-close" onClick={() => setEditing(null)} aria-label="Close">
                ×
              </button>
              <h2>{editing.title}</h2>
              <DataForm
                fields={editing.fields}
                initial={editing.initial}
                submit="Save changes"
                working={working}
                onSubmit={(e) => save(e, editing.endpoint, editing.method)}
              />
            </section>
          </div>
        )}

        {registrations && (
          <div className="react-modal-backdrop" onClick={() => setRegistrations(null)}>
            <section className="react-modal module-form-card" onClick={(e) => e.stopPropagation()}>
              <button className="modal-close" onClick={() => setRegistrations(null)} aria-label="Close">
                ×
              </button>
              <span className="section-kicker">EVENT ROSTER</span>
              <h2>{registrations.event} registrations</h2>
              {registrations.registrations.length ? (
                <div className="table-scroll-wrap">
                  <table className="portal-data-table" style={{ minWidth: 460 }}>
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Roll No.</th>
                        <th>Division</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {registrations.registrations.map((r) => (
                        <tr key={r.id}>
                          <td>{r.name}</td>
                          <td>{r.roll_number}</td>
                          <td>{r.division || '—'}</td>
                          <td>
                            <button
                              type="button"
                              className="record-delete-button"
                              onClick={async () => {
                                await action('delete-registration', r.id);
                                action('registrations', registrations.event_id);
                              }}
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty text="No students have registered for this event yet." />
              )}
            </section>
          </div>
        )}

        {studentDetail && (
          <div className="react-modal-backdrop" onClick={() => setStudentDetail(null)}>
            <section className="react-modal module-form-card" onClick={(e) => e.stopPropagation()}>
              <button className="modal-close" onClick={() => setStudentDetail(null)} aria-label="Close">
                ×
              </button>
              <span className="section-kicker">COMPLETE STUDENT RECORD</span>
              <h2>{studentDetail.student.name}</h2>
              <RecordValues values={studentDetail.student} />
              <h3>Attendance · {studentDetail.attendance_percentage}%</h3>
              <RecordCards
                rows={studentDetail.attendance}
                columns={['subject', 'date', 'lecture', 'status']}
                labels={{ subject: 'Subject', date: 'Date', lecture: 'Lecture', status: 'Status' }}
                empty="No attendance records."
              />
              <h3>Exam results</h3>
              <RecordCards
                rows={studentDetail.results}
                columns={['exam', 'subject', 'marks', 'max_marks', 'grade', 'published']}
                labels={{ exam: 'Exam', subject: 'Subject', marks: 'Marks', max_marks: 'Out of', grade: 'Grade', published: 'Published' }}
                empty="No results recorded."
              />
              <h3>Library loans</h3>
              <RecordCards
                rows={studentDetail.loans}
                columns={['title', 'issued', 'due', 'returned']}
                labels={{ title: 'Book', issued: 'Issued', due: 'Due', returned: 'Returned' }}
                empty="No loans recorded."
              />
            </section>
          </div>
        )}

        {eventDetail && (
          <div className="react-modal-backdrop" onClick={() => setEventDetail(null)}>
            <section className="react-modal module-form-card" onClick={(e) => e.stopPropagation()}>
              <button className="modal-close" onClick={() => setEventDetail(null)} aria-label="Close event details">
                ×
              </button>
              <span className="section-kicker">EVENT DETAILS</span>
              <h2>{eventDetail.title}</h2>
              <RecordValues values={eventDetail} />
            </section>
          </div>
        )}
      </motion.main>
    </PortalFrame>
  );
}

function AdminRecords({ data, role, slug, setEditing, remove, action, save, working, tableRevision }) {
  const rows = data.items || [];
  const columns =
    slug === 'students'
      ? [
          { key: 'id', label: 'Record ID' },
          { key: 'prn_number', label: 'Student ID' },
          { key: 'name', label: 'Full Name' },
          { key: 'student_id', label: 'Roll Number' },
          { key: 'course', label: 'Department' },
          { key: 'academic_year', label: 'Academic Year' },
          { key: 'year', label: 'Year' },
          { key: 'division', label: 'Division' },
          { key: 'email', label: 'Email' },
          { key: 'mobile', label: 'Contact Number' },
          { key: 'admission_date', label: 'Admission Date' },
          { key: 'address', label: 'Address' },
        ]
      : slug === 'attendance'
        ? [
            { key: 'student_name', label: 'Student Name' },
            { key: 'student_id', label: 'Student ID' },
            { key: 'student_roll_number', label: 'Roll Number' },
            { key: 'division', label: 'Division' },
            { key: 'subject', label: 'Subject' },
            { key: 'date', label: 'Attendance Date' },
            { key: 'status', label: 'Present / Absent' },
            { key: 'lecture_number', label: 'Lecture' },
          ]
        : slug === 'events'
          ? [
              { key: 'id', label: 'Event ID' },
              { key: 'title', label: 'Event Name' },
              { key: 'category', label: 'Category' },
              { key: 'event_date', label: 'Event Date' },
              { key: 'event_time', label: 'Start Time' },
              { key: 'end_time', label: 'End Time' },
              { key: 'location', label: 'Venue' },
              { key: 'organizer', label: 'Organizer' },
              { key: 'faculty_coordinator', label: 'Faculty Coordinator' },
              { key: 'registration_deadline', label: 'Registration Deadline' },
              { key: 'max_participants', label: 'Maximum Participants' },
              { key: 'registered_participants', label: 'Registered Participants' },
              { key: 'event_status', label: 'Event Status' },
            ]
          : slug === 'exams'
            ? [
                { key: 'id', label: 'Exam ID' },
                { key: 'exam_name', label: 'Examination Name' },
                { key: 'exam_type', label: 'Examination Type' },
                { key: 'academic_year', label: 'Academic Year' },
                { key: 'semester', label: 'Academic Term' },
                { key: 'subject', label: 'Subject' },
                { key: 'exam_date', label: 'Exam Date' },
                { key: 'exam_time', label: 'Time' },
                { key: 'max_marks', label: 'Maximum Marks' },
                { key: 'venue', label: 'Venue' },
                { key: 'published', label: 'Published' },
              ]
            : slug === 'library'
              ? [
                  { key: 'book_id', label: 'Book ID' },
                  { key: 'title', label: 'Book Name' },
                  { key: 'author', label: 'Author' },
                  { key: 'isbn', label: 'ISBN' },
                  { key: 'category', label: 'Category' },
                  { key: 'publisher', label: 'Publisher' },
                  { key: 'publication_year', label: 'Publication Year' },
                  { key: 'total_copies', label: 'Total Copies' },
                  { key: 'available_copies', label: 'Available Copies' },
                  { key: 'shelf_number', label: 'Shelf Number' },
                  { key: 'book_status', label: 'Book Status' },
                ]
              : data.fields.map((field) => ({ key: field.name, label: field.label }));

  const filters =
    slug === 'students'
      ? [
          { key: 'academic_year', label: 'Academic Year', options: uniqueValues(rows, 'academic_year') },
          { key: 'year', label: 'Year', options: uniqueValues(rows, 'year') },
          { key: 'division', label: 'Division', options: uniqueValues(rows, 'division') },
          { key: 'course', label: 'Department', options: uniqueValues(rows, 'course') },
        ]
      : slug === 'attendance'
        ? [
            { key: 'student_name', label: 'Student', options: uniqueValues(rows, 'student_name') },
            { key: 'subject', label: 'Subject', options: uniqueValues(rows, 'subject') },
            { key: 'date', label: 'Date', options: uniqueValues(rows, 'date') },
            { key: 'academic_year', label: 'Academic Year', options: uniqueValues(rows, 'academic_year') },
            { key: 'division', label: 'Division', options: uniqueValues(rows, 'division') },
          ]
        : slug === 'events'
          ? [
              { key: 'category', label: 'Category', options: uniqueValues(rows, 'category') },
              { key: 'event_status', label: 'Event status', options: uniqueValues(rows, 'event_status') },
            ]
          : slug === 'exams'
            ? [
                { key: 'exam_name', label: 'Examination', options: uniqueValues(rows, 'exam_name') },
                { key: 'exam_type', label: 'Exam type', options: uniqueValues(rows, 'exam_type') },
                { key: 'academic_year', label: 'Academic year', options: uniqueValues(rows, 'academic_year') },
                { key: 'subject', label: 'Subject', options: uniqueValues(rows, 'subject') },
                { key: 'published', label: 'Schedule status', options: [true, false] },
              ]
            : slug === 'library'
              ? [
                  { key: 'category', label: 'Category', options: uniqueValues(rows, 'category') },
                  {
                    key: 'available_copies',
                    label: 'Availability',
                    options: [
                      { value: 'available', label: 'Available' },
                      { value: 'unavailable', label: 'Unavailable' },
                    ],
                  },
                ]
              : [];

  const filterValue = (row, key, value) => {
    if (slug === 'library' && key === 'available_copies') {
      return value === 'available' ? Number(readRowValue(row, key)) > 0 : Number(readRowValue(row, key)) < 1;
    }
    return undefined;
  };

  const openEdit = (item, fields, endpoint, method = 'PUT', title = 'Edit record') =>
    setEditing({ title, fields, initial: item.values, endpoint, method });

  const renderActions = (item) => (
    <div className="table-row-actions">
      {slug === 'students' && (
        <button className="table-icon-button" aria-label={`View ${item.label}`} title="View full profile" onClick={() => action('detail', item.id)}>
          <Eye size={15} />
        </button>
      )}
      {slug === 'attendance' && (
        <button className="table-icon-button" aria-label="View student attendance history" title="View student history" onClick={() => action('student-report', item.values.student)}>
          <FileText size={15} />
        </button>
      )}
      {slug === 'events' && (
        <>
          <button className="table-icon-button" aria-label={`View event ${item.label}`} title="View event details" onClick={() => action('event-detail', item.id)}>
            <Eye size={15} />
          </button>
          <button className="table-icon-button" aria-label="View event registrations" title="View registrations" onClick={() => action('registrations', item.id)}>
            <UsersRound size={15} />
          </button>
        </>
      )}
      <button
        className="table-icon-button"
        aria-label={`Edit ${item.label}`}
        title="Edit record"
        onClick={() => openEdit(item, data.fields, `/api/${role}/modules/${slug}/${item.id}/`, 'PUT', `Edit ${item.label}`)}
      >
        <Pencil size={15} />
      </button>
      <button
        className="table-icon-button is-danger"
        aria-label={`Delete ${item.label}`}
        title="Delete record"
        onClick={() => remove(`/api/${role}/modules/${slug}/${item.id}/`, item.label)}
      >
        <Trash2 size={15} />
      </button>
    </div>
  );

  return (
    <>
      {data.can_create && slug !== 'attendance' && (
        <section className="module-form-card">
          <div className="module-records-heading">
            <div>
              <span className="section-kicker">CREATE CAMPUS RECORD</span>
              <h2>{slug === 'students' ? 'Add student record' : `Add ${titleSingular(data.module.title)}`}</h2>
            </div>
            <Plus size={19} />
          </div>
          {slug === 'students' && (
            <p className="profile-edit-note">
              This creates a campus record only. Student account registration remains separate.
            </p>
          )}
          <DataForm
            key={tableRevision}
            fields={data.fields}
            onSubmit={(event) => save(event, moduleUrl(role, slug))}
            working={working}
            submit={slug === 'students' ? 'Add student record' : 'Add record'}
          />
        </section>
      )}

      <section className="module-records">
        <div className="module-records-heading">
          <div>
            <span className="section-kicker">DATABASE RECORDS</span>
            <h2>Current records</h2>
          </div>
          <span className="record-count">
            {rows.length} record{rows.length === 1 ? '' : 's'}
          </span>
        </div>
        <DataTable
          key={tableRevision}
          columns={columns}
          rows={rows}
          empty="No records match this view."
          searchPlaceholder={`Search ${data.module.title.toLowerCase()}`}
          filters={filters}
          filterValue={filterValue}
          renderActions={renderActions}
          fileName={`${slug}-records.csv`}
        />
      </section>

      {data.summary_items && (
        <section className="module-records">
          <div className="module-records-heading">
            <h2>Subject-wise attendance summary</h2>
            <span className="record-count">{data.summary_items.length} student-subject records</span>
          </div>
          <DataTable
            columns={[
              { key: 'student_id', label: 'Student ID' },
              { key: 'student_name', label: 'Student Name' },
              { key: 'roll_number', label: 'Roll Number' },
              { key: 'academic_year', label: 'Academic Year' },
              { key: 'division', label: 'Division' },
              { key: 'subject_code', label: 'Subject Code' },
              { key: 'subject', label: 'Subject' },
              { key: 'total_lectures', label: 'Total Lectures' },
              { key: 'attended_lectures', label: 'Attended' },
              { key: 'absent_lectures', label: 'Absent' },
              { key: 'percentage', label: 'Attendance %' },
            ]}
            rows={data.summary_items}
            empty="Attendance summaries will appear once records are entered."
            searchPlaceholder="Search attendance summary"
            fileName="attendance-summary.csv"
            filters={[
              { key: 'division', label: 'Division', options: uniqueValues(data.summary_items, 'division') },
              { key: 'subject', label: 'Subject', options: uniqueValues(data.summary_items, 'subject') },
            ]}
          />
        </section>
      )}

      {data.subject_items && (
        <ResourceRecords
          title="Subjects"
          rows={data.subject_items}
          fields={data.subject_fields}
          role={role}
          slug={slug}
          resource="subjects"
          setEditing={setEditing}
          remove={remove}
          labels={{ name: 'Subject', code: 'Code', semester: 'Semester', academic_year: 'Academic Year' }}
          empty="No subjects have been added yet."
        />
      )}

      {data.result_items && (
        <ResourceRecords
          title="Student results"
          rows={data.result_items}
          fields={data.result_fields}
          columns={[
            { key: 'student', label: 'Student' },
            { key: 'exam_name', label: 'Exam' },
            { key: 'exam_type', label: 'Exam Type' },
            { key: 'academic_year', label: 'Academic Year' },
            { key: 'semester', label: 'Semester' },
            { key: 'subject', label: 'Subject' },
            { key: 'marks_obtained', label: 'Marks' },
            { key: 'max_marks', label: 'Out of' },
            { key: 'grade', label: 'Grade' },
            { key: 'result_date', label: 'Result Date' },
            { key: 'published', label: 'Published' },
          ]}
          filters={[
            { key: 'student', label: 'Student', options: uniqueValues(data.result_items, 'student') },
            { key: 'exam_name', label: 'Exam', options: uniqueValues(data.result_items, 'exam_name') },
            { key: 'exam_type', label: 'Exam type', options: uniqueValues(data.result_items, 'exam_type') },
            { key: 'academic_year', label: 'Academic year', options: uniqueValues(data.result_items, 'academic_year') },
            { key: 'subject', label: 'Subject', options: uniqueValues(data.result_items, 'subject') },
            { key: 'published', label: 'Status', options: [true, false] },
          ]}
          role={role}
          slug={slug}
          resource="results"
          setEditing={setEditing}
          remove={remove}
          fileName="exam-results.csv"
          labels={{
            student: 'Student',
            exam_name: 'Exam',
            exam_type: 'Exam Type',
            academic_year: 'Academic Year',
            semester: 'Semester',
            subject: 'Subject',
            marks_obtained: 'Marks',
            max_marks: 'Out of',
            result_date: 'Result Date',
            published: 'Published',
          }}
          empty="No student results have been entered yet."
        />
      )}
    </>
  );
}

function ResourceRecords({ title, rows, fields, columns, filters = [], role, slug, resource, setEditing, remove, labels, empty, fileName }) {
  const tableColumns =
    columns ||
    Object.keys(fields.reduce((result, field) => ((result[field.name] = true), result), {})).map((key) => ({
      key,
      label: labels[key] || key.replaceAll('_', ' '),
    }));
  const actions = (item) => (
    <div className="table-row-actions">
      <button
        className="table-icon-button"
        title="Edit record"
        aria-label={`Edit ${item.label}`}
        onClick={() =>
          setEditing({
            title: `Edit ${item.label}`,
            fields,
            initial: item.values,
            endpoint: `/api/${role}/modules/${slug}/${item.id}/?resource=${resource}`,
            method: 'PUT',
          })
        }
      >
        <Pencil size={15} />
      </button>
      <button
        className="table-icon-button is-danger"
        title="Delete record"
        aria-label={`Delete ${item.label}`}
        onClick={() => remove(`/api/${role}/modules/${slug}/${item.id}/?resource=${resource}`, item.label)}
      >
        <Trash2 size={15} />
      </button>
    </div>
  );
  return (
    <section className="module-records">
      <div className="module-records-heading">
        <h2>{title}</h2>
        <span className="record-count">
          {rows.length} record{rows.length === 1 ? '' : 's'}
        </span>
      </div>
      <DataTable
        columns={tableColumns}
        rows={rows}
        renderActions={actions}
        empty={empty}
        searchPlaceholder={`Search ${title.toLowerCase()}`}
        filters={filters}
        fileName={fileName}
      />
    </section>
  );
}

function DataTable({ columns, rows = [], empty = 'No records are available.', searchPlaceholder = 'Search records', filters = [], filterValue, renderActions, fileName }) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [selectedFilters, setSelectedFilters] = useState({});
  const pageSize = 8;

  const filteredRows = rows.filter((row) => {
    const text = JSON.stringify(row).toLowerCase();
    if (query && !text.includes(query.toLowerCase())) return false;
    return filters.every((filter) => {
      const selected = selectedFilters[filter.key] || '';
      if (!selected) return true;
      const custom = filterValue?.(row, filter.key, selected);
      if (custom !== undefined) return Boolean(custom);
      return String(readRowValue(row, filter.key) ?? '') === String(selected);
    });
  });

  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleRows = filteredRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const normalizedColumns = columns.map((column) => (typeof column === 'string' ? { key: column, label: column } : column));
  const exportRows = () => downloadCsv(fileName, normalizedColumns, filteredRows);

  return (
    <div className="table-panel">
      <div className="table-toolbar">
        <label className="table-search">
          <Search size={16} />
          <input
            aria-label={searchPlaceholder}
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(1);
            }}
            placeholder={searchPlaceholder}
          />
        </label>
        {filters.map((filter) => (
          <label className="table-filter" key={filter.key}>
            <span>{filter.label}</span>
            <select
              value={selectedFilters[filter.key] || ''}
              onChange={(event) => {
                setSelectedFilters((current) => ({ ...current, [filter.key]: event.target.value }));
                setPage(1);
              }}
            >
              <option value="">All</option>
              {(filter.options || []).map((option) => {
                const value = typeof option === 'object' ? option.value : option;
                const label = typeof option === 'object' ? option.label : option === true ? 'Yes' : option === false ? 'No' : option;
                return (
                  <option value={String(value)} key={String(value)}>
                    {String(label)}
                  </option>
                );
              })}
            </select>
          </label>
        ))}
        {fileName && (
          <button className="table-tool-button" type="button" onClick={exportRows}>
            <Download size={15} /> Export CSV
          </button>
        )}
      </div>

      <div className="table-count-line">
        <span>
          {filteredRows.length} matching record{filteredRows.length === 1 ? '' : 's'}
        </span>
        {filteredRows.length > pageSize && (
          <span>
            Page {currentPage} of {pageCount}
          </span>
        )}
      </div>

      {visibleRows.length ? (
        <div className="table-scroll-wrap">
          <table className="portal-data-table">
            <thead>
              <tr>
                {normalizedColumns.map((column) => (
                  <th key={column.key} scope="col">
                    {column.label}
                  </th>
                ))}
                {renderActions && (
                  <th className="table-actions-heading" scope="col">
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row, index) => (
                <tr key={row.id ?? `${currentPage}-${index}`}>
                  {normalizedColumns.map((column) => (
                    <td key={column.key}>
                      {column.render ? column.render(row) : <TableValue value={readRowValue(row, column.key)} field={column.key} />}
                    </td>
                  ))}
                  {renderActions && <td className="table-actions-cell">{renderActions(row)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="table-empty">
          <FileText size={20} />
          <p>{empty}</p>
        </div>
      )}

      {filteredRows.length > pageSize && (
        <nav className="table-pagination" aria-label="Table pages">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
            aria-label="Previous page"
          >
            <ChevronLeft size={16} />
          </button>
          <span>
            Page {currentPage} of {pageCount}
          </span>
          <button
            type="button"
            disabled={currentPage >= pageCount}
            onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
            aria-label="Next page"
          >
            <ChevronRight size={16} />
          </button>
        </nav>
      )}
    </div>
  );
}

function readRowValue(row, key) {
  if (row?.display && row.display[key] !== undefined) return row.display[key];
  if (row?.values && row.values[key] !== undefined) return row.values[key];
  return row?.[key];
}

function TableValue({ value, field }) {
  if (value === undefined || value === null || value === '') return <span className="table-muted">—</span>;
  if (typeof value === 'boolean') {
    const label =
      field === 'registration_open'
        ? value
          ? 'Open'
          : 'Closed'
        : field === 'registered'
          ? value
            ? 'Registered'
            : 'Not registered'
          : field === 'returned'
            ? value
              ? 'Returned'
              : 'Issued'
            : field === 'published'
              ? value
                ? 'Published'
                : 'Draft'
              : value
                ? 'Yes'
                : 'No';
    return <span className={`status-badge ${value ? 'is-success' : 'is-muted'}`}>{label}</span>;
  }
  if (field === 'status') {
    const normalized = String(value).toLowerCase();
    const positive = ['present', 'returned', 'available'].includes(normalized);
    return (
      <span className={`status-badge ${positive ? 'is-success' : 'is-warning'}`}>
        {String(value).replace(/\b\w/g, (char) => char.toUpperCase())}
      </span>
    );
  }
  if (field === 'event_status') {
    const normalized = String(value).toLowerCase();
    const statusClass = normalized === 'ongoing' ? 'is-success' : normalized === 'completed' ? 'is-muted' : 'is-warning';
    return <span className={`status-badge ${statusClass}`}>{value}</span>;
  }
  if (field === 'book_status') {
    return <span className={`status-badge ${value === 'Available' ? 'is-success' : 'is-muted'}`}>{value}</span>;
  }
  return String(value);
}

function uniqueValues(rows, key) {
  return [...new Set(rows.map((row) => readRowValue(row, key)).filter((value) => value !== undefined && value !== null && String(value).trim()))].sort((left, right) =>
    String(left).localeCompare(String(right)),
  );
}

function downloadCsv(fileName, columns, rows) {
  if (!fileName) return;
  const quote = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const lines = [columns.map((column) => quote(column.label)).join(',')];
  rows.forEach((row) => lines.push(columns.map((column) => quote(readRowValue(row, column.key))).join(',')));
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

function titleSingular(title) {
  return (
    {
      'Manage Attendance': 'attendance record',
      'Manage Events': 'event',
      'Manage Exams & Results': 'exam schedule',
      'Manage Library': 'book',
      'Manage Notices': 'notice',
      'Manage Students': 'student',
    }[title] || 'record'
  );
}

function AttendanceEntryForm({ fields, students = [], onSubmit, working }) {
  const [values, setValues] = useState({});
  const departments = uniqueValues(students, 'department');
  const departmentStudents = students.filter((student) => !values.department_filter || student.department === values.department_filter);
  const years = uniqueValues(departmentStudents, 'academic_year');
  const yearStudents = departmentStudents.filter((student) => !values.academic_year_filter || student.academic_year === values.academic_year_filter);
  const divisions = uniqueValues(yearStudents, 'division');
  const filteredStudents = yearStudents.filter((student) => !values.division_filter || student.division === values.division_filter);
  const choices = (options) => options.map((value) => ({ value, label: value }));
  const filterFields = [
    { name: 'department_filter', label: 'Department', type: 'select', choices: choices(departments) },
    { name: 'academic_year_filter', label: 'Academic Year', type: 'select', choices: choices(years) },
    { name: 'division_filter', label: 'Division', type: 'select', choices: choices(divisions) },
  ];
  const updateFilter = (name, value) =>
    setValues((current) => {
      const next = { ...current, [name]: value, student: '' };
      if (name === 'department_filter') {
        next.academic_year_filter = '';
        next.division_filter = '';
      }
      if (name === 'academic_year_filter') next.division_filter = '';
      return next;
    });

  return (
    <form className="module-form attendance-entry-form" onSubmit={onSubmit}>
      <div className="attendance-student-filters">
        {filterFields.map((field) => (
          <Field key={field.name} field={field} value={values[field.name] || ''} onChange={updateFilter} />
        ))}
      </div>
      {fields.map((field) => {
        const currentField =
          field.name === 'student'
            ? { ...field, choices: filteredStudents.map((student) => ({ value: String(student.value), label: student.label })) }
            : field;
        return (
          <Field
            key={field.name}
            field={currentField}
            value={values[field.name] ?? ''}
            onChange={(name, value) => setValues((current) => ({ ...current, [name]: value }))}
          />
        );
      })}
      <button type="submit" className="button button-primary" disabled={working}>
        {working ? 'Saving…' : 'Save attendance'} <span>↗</span>
      </button>
    </form>
  );
}

function DataForm({ fields = [], initial = EMPTY_FORM_VALUES, onSubmit, submit = 'Save', working = false }) {
  const initialValues = initial || EMPTY_FORM_VALUES;
  const [values, setValues] = useState(initialValues);
  useEffect(() => setValues(initialValues), [initialValues]);
  return (
    <form className="module-form" onSubmit={onSubmit}>
      {fields.map((field) => (
        <Field
          key={field.name}
          field={field}
          value={values[field.name] ?? (field.type === 'checkbox' ? false : '')}
          onChange={(name, value) => setValues((current) => ({ ...current, [name]: value }))}
        />
      ))}
      <button type="submit" className="button button-primary" disabled={working}>
        {working ? 'Saving…' : submit} <span>↗</span>
      </button>
    </form>
  );
}

function RecordCards({ title, rows = [], columns = [], labels = {}, empty, className = '' }) {
  return (
    <section className={`module-records ${className}`}>
      {title && <h2>{title}</h2>}
      {rows?.length ? (
        <div className="module-record-grid">
          {rows.map((row, i) => (
            <article className="module-record-card" key={row.id ?? i}>
              <RecordValues values={row} columns={columns} labels={labels} />
            </article>
          ))}
        </div>
      ) : (
        <Empty text={empty} />
      )}
    </section>
  );
}

function RecordValues({ values, columns, labels = {} }) {
  return (columns || Object.keys(values)).map(
    (k) =>
      values[k] !== undefined && (
        <div className="record-field" key={k}>
          <span>{labels[k] || k.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}</span>
          <p>{String(values[k] ?? '—')}</p>
        </div>
      ),
  );
}

function Empty({ text }) {
  return (
    <div className="module-empty">
      <FeatureIcon name="notices" />
      <p>{text}</p>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
