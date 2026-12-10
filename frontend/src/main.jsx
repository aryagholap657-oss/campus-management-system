import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const api = async (url, options = {}) => {
  const method = options.method || 'GET';
  const headers = { ...(options.headers || {}) };
  if (!['GET', 'HEAD'].includes(method)) {
    headers['Content-Type'] = 'application/json';
    headers['X-CSRFToken'] = document.cookie.split('; ').find((item) => item.startsWith('csrftoken='))?.split('=').slice(1).join('=') || document.querySelector('meta[name="csrf-token"]')?.content || '';
  }
  const response = await fetch(url, { ...options, method, headers, credentials: 'same-origin' });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || 'Something went wrong. Please try again.');
  return body;
};

const moduleUrl = (role, slug) => `/api/${role}/modules/${slug}/`;
const symbols = { students: '◉', attendance: '✓', events: '◷', exams: '▦', library: '▤', notices: '≡' };

function App() {
  const pathScreen = () => {
    const path = location.pathname.replace(/^\/+|\/+$/g, '');
    if (path === 'student/login') return 'student/login';
    if (path === 'student/register') return 'student/register';
    if (path === 'student/dashboard') return 'student/dashboard';
    if (path.startsWith('student/modules/')) return `student/module/${path.split('/')[2]}`;
    if (path === 'campus-admin/login') return 'admin/login';
    if (path === 'campus-admin/dashboard') return 'admin/dashboard';
    if (path.startsWith('campus-admin/modules/')) return `admin/module/${path.split('/')[2]}`;
    return 'home';
  };
  const [screen, setScreen] = useState(location.hash.startsWith('#/') ? location.hash.slice(2) : pathScreen());
  const [session, setSession] = useState(null);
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
    return data;
  };
  useEffect(() => {
    refreshSession().catch(() => setSession(null));
    const change = () => setScreen(location.hash.startsWith('#/') ? location.hash.slice(2) : pathScreen());
    addEventListener('hashchange', change);
    return () => removeEventListener('hashchange', change);
  }, []);

  const submitAuth = async (event, action) => {
    event.preventDefault(); setBusy(true); setNotice('');
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await api(`/api/auth/${action}/`, { method: 'POST', body: JSON.stringify(values) });
      if (action === 'register') { go('student/login'); setNotice('Your account is ready. Sign in with your name, roll number, and password.'); }
      else { const data = await refreshSession(); go(`${data.role}/dashboard`); }
    } catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  };

  const logout = async () => {
    setBusy(true);
    try { await api('/api/auth/logout/', { method: 'POST', body: '{}' }); setSession(null); go('home'); }
    catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  };

  const parts = screen.split('/');
  const role = parts[0];
  if (screen === 'home') return <Landing go={go} />;
  if (screen === 'student/login' || screen === 'admin/login' || screen === 'student/register') {
    return <AuthPage type={screen} go={go} onSubmit={submitAuth} busy={busy} notice={notice} />;
  }
  if (!session) return <AuthPage type={role === 'admin' ? 'admin/login' : 'student/login'} go={go} onSubmit={submitAuth} busy={busy} notice={notice} />;
  if (role !== session.role) return <Dashboard session={session} go={go} logout={logout} />;
  if (parts[1] === 'dashboard') return <Dashboard session={session} go={go} logout={logout} />;
  if (parts[1] === 'module' && parts[2]) return <ModulePage key={`${role}-${parts[2]}`} role={role} slug={parts[2]} session={session} go={go} logout={logout} setNotice={setNotice} notice={notice} />;
  return <Dashboard session={session} go={go} logout={logout} />;
}

function Landing({ go }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const features = [
    {number:'01', icon:'♙', title:'Student Management', text:'Keep student profiles and academic details organized in one clear place.'},
    {number:'02', icon:'✓', title:'Attendance', text:'Follow attendance records and subject-wise progress throughout the term.'},
    {number:'03', icon:'✳', title:'Campus Events', text:'Discover campus activities and register for events that bring people together.'},
    {number:'04', icon:'▦', title:'Exam & Results', text:'Stay informed with published exam schedules and results in one portal.'},
    {number:'05', icon:'▤', title:'Library Management', text:'Browse the collection and keep track of book availability and loan details.'},
  ];
  const nav = [['Home','home'],['About','about'],['Features','features'],['Events','events'],['Contact','contact']];
  const closeMenu = () => setMenuOpen(false);
  const scrollLink = (id) => `#${id}`;
  return <div className="landing-page" style={{'--landing-campus-image': `url("${import.meta.env.BASE_URL}main/images/campus-hero.jpg")` }}>
    <header className="landing-header">
      <nav className="landing-nav" aria-label="Main navigation">
        <a className="landing-brand" href="#home" onClick={closeMenu}><span className="landing-brand-mark">C</span><span>OUR CAMPUS<small>LEARN · GROW · BELONG</small></span></a>
        <button className="landing-menu-toggle" type="button" aria-expanded={menuOpen} aria-label={menuOpen?'Close navigation menu':'Open navigation menu'} onClick={()=>setMenuOpen(!menuOpen)}><span/><span/><span/></button>
        <div className={`landing-nav-links ${menuOpen?'is-open':''}`}>{nav.map(([label,id])=><a key={id} className={id==='home'?'is-active':''} href={scrollLink(id)} onClick={closeMenu}>{label}</a>)}<button className="landing-nav-login" onClick={()=>{closeMenu();go('student/login');}}>Portal sign in <span>↗</span></button></div>
      </nav>
    </header>

    <main>
      <section className="landing-hero" id="home">
        <div className="landing-hero-image" aria-hidden="true" />
        <div className="landing-hero-overlay" aria-hidden="true" />
        <div className="landing-hero-content">
          <span className="landing-eyebrow"><i/> YOUR CAMPUS, CONNECTED</span>
          <h1>Where your<br/>next chapter <em>begins.</em></h1>
          <p>A welcoming home for campus life. Find the information, opportunities, and people that help you make every day count.</p>
          <div className="landing-hero-actions"><button className="landing-button landing-button-teal" onClick={()=>go('student/login')}>Student Login <span>↗</span></button><button className="landing-button landing-button-glass" onClick={()=>go('admin/login')}><span className="login-shield">◆</span> Admin Login</button></div>
          <div className="landing-hero-note"><span className="hero-note-line"/><span>A campus community built to move forward, together.</span></div>
        </div>
        <div className="landing-hero-caption"><span className="caption-dot"/> A place to learn, connect and belong</div>
        <a href="#about" className="landing-scroll-cue" aria-label="Scroll to About Our Campus"><span>SCROLL TO EXPLORE</span><i/></a>
      </section>

      <section className="landing-about landing-section" id="about"><div className="landing-container about-layout">
        <div className="about-photo-wrap"><div className="about-photo" role="img" aria-label="Sunny university campus courtyard"/><div className="about-photo-tag"><span>✦</span><div><strong>Made for campus life</strong><small>One connected community</small></div></div><span className="about-photo-ring"/></div>
        <div className="about-copy"><span className="landing-kicker">ABOUT OUR CAMPUS</span><h2>A brighter way to<br/>experience <em>college.</em></h2><p>Campus life is full of possibility. Our Campus brings essential student services into one thoughtfully connected space, so students can stay informed and campus teams can keep everything moving smoothly.</p><p>From student details and attendance to events, exams, and the library, find your campus essentials without losing sight of what matters most.</p><a className="landing-text-link" href="#features">Explore campus features <span>↗</span></a></div>
      </div></section>

      <section className="landing-features landing-section" id="features"><div className="landing-container"><div className="landing-section-heading"><div><span className="landing-kicker">CAMPUS, MADE SIMPLE</span><h2>Everything in its<br/><em>right place.</em></h2></div><p>Five essential tools. One welcoming portal. Designed to make the everyday parts of campus life feel easier.</p></div>
        <div className="landing-feature-grid">{features.map((feature)=><article className="landing-feature-card" key={feature.number}><div className="feature-card-top"><span className="feature-icon">{feature.icon}</span><span className="feature-number">{feature.number}</span></div><h3>{feature.title}</h3><p>{feature.text}</p><span className="feature-card-rule"/></article>)}</div>
      </div></section>

      <section className="landing-events landing-section" id="events"><div className="landing-container"><div className="events-panel"><div className="events-panel-copy"><span className="landing-kicker">WHAT’S HAPPENING</span><h2>Make room for<br/><em>what’s next.</em></h2><p>From campus gatherings to academic milestones, keep the moments that matter close by. Sign in to see the latest published events and schedules for your campus.</p><button className="landing-button landing-button-navy" onClick={()=>go('student/login')}>Explore campus events <span>↗</span></button></div><div className="events-list"><div className="events-list-heading"><span>IN YOUR CAMPUS PORTAL</span><span className="events-live"><i/> LIVE UPDATES</span></div>{[['✳','Campus events','Find activities and register from your student portal.'],['▦','Exam calendar','Check published dates, times, and venues.'],['≡','Campus notices','Catch important updates from your campus team.']].map(([icon,title,copy],i)=><div className="event-preview" key={title}><span className="event-preview-icon">{icon}</span><div><strong>{title}</strong><p>{copy}</p></div><span className="event-preview-index">0{i+1}</span></div>)}</div></div></div></section>

      <section className="landing-stats"><div className="landing-container stats-inner"><div className="stats-intro"><span className="landing-kicker">ONE CAMPUS, MORE POSSIBILITIES</span><h2>Connected for<br/><em>every day.</em></h2></div><div className="stat-item"><strong>06</strong><span>connected campus<br/>modules</span></div><div className="stat-item"><strong>02</strong><span>dedicated student<br/>and admin portals</span></div><div className="stat-item"><strong>01</strong><span>shared campus<br/>community</span></div></div></section>

      <section className="landing-perspectives landing-section"><div className="landing-container"><div className="landing-section-heading"><div><span className="landing-kicker">BUILT AROUND YOUR CAMPUS</span><h2>One portal.<br/><em>Many perspectives.</em></h2></div><p>Different roles, shared purpose. Campus services stay organized while each person gets a view shaped around what they need.</p></div><div className="perspective-grid"><article className="perspective-card perspective-student"><span className="perspective-quote">“</span><p>Keep your profile, attendance, events, results, library loans, and campus notices close at hand.</p><div className="perspective-person"><span className="perspective-avatar">S</span><div><strong>Student space</strong><small>Services for the student journey</small></div></div></article><article className="perspective-card perspective-faculty"><span className="perspective-quote">“</span><p>Manage campus records from a dedicated workspace with tools grouped by the work you do.</p><div className="perspective-person"><span className="perspective-avatar">A</span><div><strong>Campus team space</strong><small>Management tools for authorized admins</small></div></div></article></div></div></section>

      <section className="landing-contact" id="contact"><div className="landing-container contact-layout"><div><span className="landing-kicker">WE’RE HERE TO HELP</span><h2>Your next step<br/>starts <em>here.</em></h2><p>Sign in to explore your campus portal, or get in touch with your campus team for help getting started.</p></div><div className="contact-actions"><button className="landing-button landing-button-teal" onClick={()=>go('student/login')}>Student Login <span>↗</span></button><button className="landing-button landing-button-outline" onClick={()=>go('admin/login')}>Admin Login <span>↗</span></button><a href="mailto:hello@ourcampus.edu" className="contact-email"><span>✉</span> hello@ourcampus.edu</a></div><span className="contact-orbit" aria-hidden="true">✳</span></div></section>
    </main>

    <footer className="landing-footer"><div className="landing-container"><div className="footer-main"><a className="landing-brand footer-logo" href="#home"><span className="landing-brand-mark">C</span><span>OUR CAMPUS<small>LEARN · GROW · BELONG</small></span></a><p>One campus community.<br/>Everything you need to move forward.</p><div className="footer-links"><a href="#about">About</a><a href="#features">Features</a><a href="#events">Events</a><a href="#contact">Contact</a></div><div className="footer-portals"><button onClick={()=>go('student/login')}>Student Login ↗</button><button onClick={()=>go('admin/login')}>Admin Login ↗</button></div></div><div className="footer-bottom"><span>© {new Date().getFullYear()} Our Campus. Made for campus life.</span><a href="https://unsplash.com/photos/NlFyPKxXORo" target="_blank" rel="noreferrer">Campus photo via Unsplash</a><button onClick={()=>window.scrollTo({top:0,behavior:'smooth'})}>Back to top ↑</button></div></div></footer>
  </div>;
}

function AuthPage({ type, go, onSubmit, busy, notice }) {
  const isAdmin = type === 'admin/login'; const register = type === 'student/register';
  const switchText = isAdmin
    ? <>Logging in as a student? <a href="#/student/login" onClick={(e)=>{e.preventDefault();go('student/login');}}>Student login</a></>
    : register
      ? <>Already registered? <a href="#/student/login" onClick={(e)=>{e.preventDefault();go('student/login');}}>Log in</a></>
      : <>New here? <a href="#/student/register" onClick={(e)=>{e.preventDefault();go('student/register');}}>Register as a student</a> · Admin? <a href="#/admin/login" onClick={(e)=>{e.preventDefault();go('admin/login');}}>Log in here</a></>;
  return <div className="portal-page"><header className="portal-header"><a className="brand" href="#" onClick={(e) => { e.preventDefault(); go('home'); }}><span className="brand-mark">✿</span> our campus</a><button className="portal-home-link" onClick={() => go('home')}>← Back to home</button></header><main className={`portal-main ${register ? 'registration-main' : ''}`}><section className={`portal-card ${register ? 'registration-card' : ''}`}><span className="portal-icon">{isAdmin ? '▣' : register ? '＋' : '◉'}</span><span className="section-kicker">{isAdmin ? 'CAMPUS TEAM ACCESS' : register ? 'JOIN YOUR CAMPUS COMMUNITY' : 'YOUR CAMPUS, YOUR COMMUNITY'}</span><h1 className="portal-title">{isAdmin ? <>Admin <em>Login</em></> : register ? <>Student <em>Registration</em></> : <>Student <em>Login</em></>}</h1><p className="portal-copy">{isAdmin ? 'Sign in with your authorized staff account.' : register ? 'Create your student profile with your name, roll number, and password.' : 'Sign in with the name, roll number, and password linked to your student account.'}</p>{notice && <p className="portal-error" role="alert">{notice}</p>}<form className="portal-form" onSubmit={(e) => onSubmit(e, register ? 'register' : 'login')}>
    {register ? <><Field field={{name:'name',label:'Name',required:true}}/><Field field={{name:'student_id',label:'Roll Number',required:true}}/><Field field={{name:'password',label:'Password',required:true,type:'password'}}/></> : isAdmin ? <><Field field={{name:'username',label:'Admin Username',required:true}}/><Field field={{name:'password',label:'Password',required:true,type:'password'}}/><input type="hidden" name="role" value="admin"/></> : <><Field field={{name:'name',label:'Name',required:true}}/><Field field={{name:'student_id',label:'Roll Number',required:true}}/><Field field={{name:'password',label:'Password',required:true,type:'password'}}/><input type="hidden" name="role" value="student"/></>}
     <button className="button button-primary portal-submit" disabled={busy} type="submit">{busy ? 'Please wait…' : register ? 'Create account' : 'Continue'} <span>↗</span></button></form><p className="portal-switch">{switchText}</p></section><span className="portal-decoration portal-decoration-one">✿</span><span className="portal-decoration portal-decoration-two">✧</span></main></div>;
}

function Dashboard({ session, go, logout }) {
  const admin = session.role === 'admin';
  return <PortalFrame session={session} go={go} logout={logout} admin={admin}>
    <main className="dashboard-frame"><aside className="dashboard-sidebar"><span className="section-kicker">{admin?'ADMIN':'STUDENT'} MENU</span><nav>{session.modules.map((item)=><a href={`#/${session.role}/module/${item.slug}`} key={item.slug} onClick={(e)=>{e.preventDefault();go(`${session.role}/module/${item.slug}`);}}><span aria-hidden="true">{item.icon}</span>{item.title}</a>)}</nav></aside><div className="dashboard-main"><section className="dashboard-welcome"><span className="section-kicker">{admin?'CAMPUS TEAM SPACE':'YOUR CAMPUS SPACE'}</span><h1 className="portal-title">Welcome, <em>{session.name}!</em> <span>✿</span></h1><p>{admin?'Manage campus records from one place. Choose a module to get started.':'Your campus essentials, all in one place.'}</p></section><section className="dashboard-grid">{session.modules.map((item,index)=><a className="dashboard-tile dashboard-link-tile" key={item.slug} href={`#/${session.role}/module/${item.slug}`} onClick={(e)=>{e.preventDefault();go(`${session.role}/module/${item.slug}`);}}><span className="dashboard-tile-icon">{item.icon}</span><span className="dashboard-label">{admin?'MANAGEMENT MODULE':'CAMPUS MODULE'} {String(index+1).padStart(2,'0')}</span><h2>{item.title}</h2><p>{item.description}</p><span className="dashboard-status">Open module ↗</span></a>)}</section></div></main>
  </PortalFrame>;
}

function PortalFrame({session,go,logout,admin,children}) { return <div className="portal-page dashboard-page"><header className="portal-header"><a className="brand" href="#/" onClick={(e)=>{e.preventDefault();go('home');}}><span className="brand-mark">✿</span> our campus</a><div className="dashboard-nav-actions"><span className="dashboard-nav-name">{session.name}</span><button className="logout-button" onClick={logout}>Log out ↗</button></div></header>{children}</div>; }

function Field({field, value='', onChange, error, disabled=false}) {
  const id = `field-${field.name}`;
  const [showPassword, setShowPassword] = useState(false);
  const [localValue, setLocalValue] = useState(value ?? (field.type === 'checkbox' ? false : ''));
  const isControlled = typeof onChange === 'function';
  const currentValue = isControlled ? (value ?? (field.type === 'checkbox' ? false : '')) : localValue;
  const type = field.type === 'password'
    ? (showPassword ? 'text' : 'password')
    : field.type === 'number' ? 'number'
      : field.type === 'date' ? 'date'
        : field.type === 'time' ? 'time'
          : field.type === 'datetime-local' ? 'datetime-local' : 'text';
  const common = {
    id, name: field.name, required: field.required, value: currentValue, disabled,
    onChange: (e) => {
      const nextValue = field.type === 'checkbox' ? e.target.checked : e.target.value;
      if (!isControlled) setLocalValue(nextValue);
      onChange?.(field.name, nextValue);
    },
  };
  return <div className="react-field">
    <label htmlFor={id}>{field.label}{field.required ? ' *' : ''}</label>
    {field.type === 'select'
      ? <select {...common}><option value="">Select {field.label.toLowerCase()}</option>{(field.choices || []).map((choice) => <option value={choice.value} key={choice.value}>{choice.label}</option>)}</select>
      : field.type === 'textarea'
        ? <textarea {...common} rows="3" />
        : field.type === 'checkbox'
          ? <input {...common} type="checkbox" checked={Boolean(currentValue)} value="on" />
          : field.type === 'password'
            ? <span className="react-password-wrap">
                <input {...common} className="react-password-input" type={type} autoComplete="current-password" />
                <button className="password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword((shown) => !shown)}>{showPassword ? 'Hide' : 'Show'}</button>
              </span>
            : <input {...common} type={type} step={field.type === 'number' ? 'any' : undefined} />}
    {field.help_text && <small>{field.help_text}</small>}
    {error && <small className="field-error">{error}</small>}
  </div>;
}

function ModulePage({role,slug,session,go,logout,setNotice,notice}) {
  const [data,setData] = useState(null); const [loading,setLoading] = useState(true); const [error,setError] = useState(''); const [editing,setEditing] = useState(null); const [working,setWorking] = useState(false); const [search,setSearch] = useState(''); const [registrations,setRegistrations] = useState(null); const [studentDetail,setStudentDetail] = useState(null);
  const load = async (query='') => { setLoading(true); setError(''); try { setData(await api(moduleUrl(role,slug)+(query?`?q=${encodeURIComponent(query)}`:''))); } catch(e) {setError(e.message);} finally {setLoading(false);} };
  useEffect(()=>{load();},[role,slug]);
  const save = async (event, endpoint, method='POST') => { event.preventDefault(); setWorking(true); setError(''); const body=Object.fromEntries(new FormData(event.currentTarget)); for(const f of (editing?.fields||[])) if(f.type==='checkbox'&&!Object.hasOwn(body,f.name)) body[f.name]=false;
    try { await api(endpoint,{method,body:JSON.stringify(body)});setEditing(null);setNotice('Changes saved successfully.');await load(search);}catch(e){setError(e.message);}finally{setWorking(false);} };
  const remove = async (endpoint) => {if(!confirm('Delete this record?'))return;try{await api(endpoint,{method:'DELETE'});await load(search);}catch(e){setError(e.message);}};
  const action = async (name, pk, body={}) => {const targetSlug=name==='student-report'?'students':slug;const targetAction=name==='student-report'?'detail':name;setWorking(true);setError('');try{let result=await api(`/api/${role}/modules/${targetSlug}/${targetAction}/${pk?`${pk}/`:''}`,{method:['registrations','detail','student-report'].includes(name)?'GET':'POST',...(['registrations','detail','student-report'].includes(name)?{}:{body:JSON.stringify(body)})});if(name==='registrations')setRegistrations(result);else if(['detail','student-report'].includes(name))setStudentDetail(result);else await load(search);}catch(e){setError(e.message);}finally{setWorking(false);}};
  const admin=role==='admin'; const title=data?.module?.title || ({students:'Student Details',attendance:'Attendance',events:'Campus Events',exams:'Exam & Results',library:'Library',notices:'Notices'}[slug]);
  return <PortalFrame session={session} go={go} logout={logout} admin={admin}><main className="module-main"><a className="module-back-link" href={`#/${role}/dashboard`} onClick={e=>{e.preventDefault();go(`${role}/dashboard`);}}>← Back to {admin?'admin':'student'} dashboard</a>{data&&<section className="module-heading"><span className="dashboard-tile-icon module-heading-icon">{data.module.icon}</span><div><span className="section-kicker">{admin?'CAMPUS MANAGEMENT':'YOUR CAMPUS SPACE'}</span><h1 className="portal-title">{title}</h1><p>{data.module.description}</p></div></section>}
      {notice&&<p className="portal-success" role="status">{notice}</p>}{error&&<p className="portal-error" role="alert">{error}</p>}{loading&&<div className="module-empty">Loading campus records…</div>}
      {data&&slug==='students'&&admin&&<form className="module-search" onSubmit={e=>{e.preventDefault();load(search);}}><label htmlFor="student-search">Search by name, roll number or PRN</label><div><input id="student-search" type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search students"/><button className="button button-light">Search</button></div></form>}
      {data&&slug==='students'&&role==='student'&&<><article className="module-record-card"><span className="dashboard-label">REGISTERED FULL NAME</span><h2>{data.profile.values.name}</h2><p>{data.profile.values.student_id}{data.profile.values.course?` · ${data.profile.values.course}`:''}</p></article><section className="module-form-card"><div className="profile-completion-heading"><h2>Profile completion</h2><strong>{data.profile_completion}%</strong></div><div className="progress-track"><i style={{width:`${data.profile_completion}%`}}/></div><DataForm key="student-profile" fields={data.fields} initial={data.profile.values} submit="Save profile" onSubmit={e=>save(e,moduleUrl(role,slug))} working={working}/></section></>}
      {data&&slug==='attendance'&&role==='student'&&<><section className="attendance-summary"><div><span className="dashboard-label">OVERALL ATTENDANCE</span><strong>{data.overall}%</strong></div><p>Calculated from your recorded lectures.</p></section><RecordCards rows={data.items} columns={['subject','total','present','absent','percentage']} labels={{subject:'Subject',total:'Total Lectures',present:'Present Lectures',absent:'Absent Lectures',percentage:'Attendance'}} empty="Attendance will appear after your instructors record lectures."/></>}
      {data&&slug==='events'&&role==='student'&&<section className="module-records"><div className="module-records-heading"><h2>College events</h2><span className="record-count">{data.items.length} events</span></div>{data.items.length?<div className="module-record-grid">{data.items.map(e=><article className="module-record-card" key={e.id}><span className="event-state">{e.registration_open?'UPCOMING':'COMPLETED OR CLOSED'}</span><RecordValues values={{'Event Name':e.title,Date:e.date,Time:e.time||'To be announced',Venue:e.location,Description:e.description}}/>{e.registered?<span className="dashboard-status">You’re registered ✓</span>:e.registration_open?<button className="button button-primary" disabled={working} onClick={()=>action('register',e.id)}>Register for event</button>:<span className="dashboard-status">Registration closed</span>}</article>)}</div>:<Empty text="No published events are available right now."/>}</section>}
      {data&&slug==='exams'&&role==='student'&&<><section className="module-records"><h2>Exam schedule</h2><RecordCards rows={data.schedules} columns={['semester','subject','date','time','venue']} labels={{semester:'Semester',subject:'Subject',date:'Date',time:'Time',venue:'Venue'}} empty="No published exam schedules are available."/></section><section className="module-records"><h2>Published results</h2><RecordCards rows={data.results} columns={['exam','semester','subject','marks','max_marks','percentage','date']} labels={{exam:'Exam',semester:'Semester',subject:'Subject',marks:'Marks',max_marks:'Out of',percentage:'Percentage',date:'Result Date'}} empty="No published results are available."/></section></>}
      {data&&slug==='library'&&role==='student'&&<><section className="module-records"><h2>Book catalogue</h2><RecordCards rows={data.books} columns={['book_id','title','author','available','total']} labels={{book_id:'Book ID',title:'Title',author:'Author',available:'Available copies',total:'Total copies'}} empty="No books are listed."/></section><section className="module-records"><h2>Your loans</h2><RecordCards rows={data.loans} columns={['title','author','issued','due','returned']} labels={{title:'Book',author:'Author',issued:'Issued',due:'Due date',returned:'Returned'}} empty="No book loans have been recorded."/></section></>}
      {data&&slug==='notices'&&role==='student'&&<section className="module-records"><h2>Published notices</h2>{data.items.length?<div className="notice-list">{data.items.map(n=><article className={`notice-card ${n.important?'notice-important':''}`} key={n.id}><div className="notice-meta">{n.important&&<span className="important-label">IMPORTANT</span>}<time>{n.date}</time></div><h2>{n.title}</h2><p>{n.message}</p></article>)}</div>:<Empty text="There are no published notices yet."/>}</section>}

      {data&&admin&&slug==='attendance'&&<><section className="module-form-card"><h2>Add subject</h2><DataForm fields={data.subject_fields} onSubmit={e=>save(e,`/api/admin/modules/attendance/subjects/`)} working={working}/></section><RecordCards title="Subjects" rows={data.subjects} columns={['label']} labels={{label:'Subject'}} empty="No subjects have been added yet."/></>}
      {data&&admin&&slug==='exams'&&<section className="module-form-card"><h2>Enter or publish student results</h2><DataForm fields={data.result_fields} onSubmit={e=>save(e,`/api/admin/modules/exams/results/`)} working={working}/></section>}
      {data&&admin&&slug==='library'&&<section className="module-form-card"><h2>Issue a book to a student</h2><DataForm fields={data.issue_fields} onSubmit={e=>save(e,`/api/admin/modules/library/issue/`)} working={working}/></section>}
      {data&&admin&&slug==='library'&&<section className="module-records"><h2>Library loans</h2><div className="module-record-grid">{data.loans.map(l=><article className="module-record-card" key={l.id}><span className="dashboard-label">{l.student}</span><h3>{l.book_title}</h3><p>Issued {l.issued} · Due {l.due}</p>{l.returned?<span className="dashboard-status">Returned</span>:<button className="record-edit-link" onClick={()=>action('return',l.id)}>Mark returned</button>}</article>)}</div></section>}
      {data&&admin&&data.items&&<AdminRecords data={data} role={role} slug={slug} setEditing={setEditing} remove={remove} action={action} save={save} working={working} />}
      {editing&&<div className="react-modal-backdrop" onClick={()=>setEditing(null)}><section className="react-modal module-form-card" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setEditing(null)} aria-label="Close">×</button><h2>{editing.title}</h2><DataForm fields={editing.fields} initial={editing.initial} submit="Save changes" working={working} onSubmit={e=>save(e,editing.endpoint,editing.method)}/></section></div>}
      {registrations&&<div className="react-modal-backdrop" onClick={()=>setRegistrations(null)}><section className="react-modal module-form-card" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setRegistrations(null)}>×</button><h2>{registrations.event} registrations</h2>{registrations.registrations.map(r=><p key={r.id}>{r.name} · {r.roll_number} <button onClick={async()=>{await action('delete-registration',r.id);action('registrations',registrations.event_id);}}>Remove</button></p>)}</section></div>}
      {studentDetail&&<div className="react-modal-backdrop" onClick={()=>setStudentDetail(null)}><section className="react-modal module-form-card" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setStudentDetail(null)}>×</button><h2>{studentDetail.student.name}</h2><RecordValues values={studentDetail.student}/><h3>Attendance · {studentDetail.attendance_percentage}%</h3><RecordCards rows={studentDetail.attendance} columns={['subject','date','lecture','status']} labels={{subject:'Subject',date:'Date',lecture:'Lecture',status:'Status'}} empty="No attendance records."/><h3>Exam results</h3><RecordCards rows={studentDetail.results} columns={['exam','subject','marks','max_marks','published']} labels={{exam:'Exam',subject:'Subject',marks:'Marks',max_marks:'Out of',published:'Published'}} empty="No results recorded."/><h3>Library loans</h3><RecordCards rows={studentDetail.loans} columns={['title','issued','due','returned']} labels={{title:'Book',issued:'Issued',due:'Due',returned:'Returned'}} empty="No loans recorded."/></section></div>}
    </main></PortalFrame>;
}

function AdminRecords({data,role,slug,setEditing,remove,action,save,working}) {
  const columns=Object.keys(data.fields.reduce((a,f)=>(a[f.name]=true,a),{})); const rows=data.items || [];
  const openEdit=(item,fields,endpoint,method='PUT',title='Edit record')=>setEditing({title,fields,initial:item.values,endpoint,method});
  return <><section className="module-records"><div className="module-records-heading"><div><span className="section-kicker">DATABASE RECORDS</span><h2>Current records</h2></div><span className="record-count">{rows.length} record{rows.length===1?'':'s'}</span></div>{rows.length?<div className="module-record-grid">{rows.map(item=><article className="module-record-card" key={item.id}><span className="dashboard-label">{item.label}</span>{columns.map(k=>item.values[k]!==undefined&&<div className="record-field" key={k}><span>{data.fields.find(f=>f.name===k)?.label||k.replaceAll('_',' ')}</span><p>{String(item.display?.[k]??item.values[k]??'—')}</p></div>)}<div className="record-actions">{slug==='students'&&<button className="record-edit-link" onClick={()=>action('detail',item.id)}>View profile</button>}{slug==='attendance'&&<button className="record-edit-link" onClick={()=>action('student-report',item.values.student)}>Student report</button>}{slug==='events'&&<button className="record-edit-link" onClick={()=>action('registrations',item.id)}>Registrations</button>}<button className="record-edit-link" onClick={()=>openEdit(item,data.fields,`/api/${role}/modules/${slug}/${item.id}/`,'PUT',`Edit ${item.label}`)}>Edit</button><button className="record-delete-button" onClick={()=>remove(`/api/${role}/modules/${slug}/${item.id}/`)}>Delete</button></div></article>)}</div>:<Empty text="No records match this view."/>}{data.can_create&&<section className="module-form-card"><h2>Add {titleSingular(data.module.title)}</h2><DataForm fields={data.fields} onSubmit={e=>save(e,moduleUrl(role,slug))} working={working} submit="Add record"/></section>}</section>
    {data.subject_items&&<ResourceRecords title="Subjects" rows={data.subject_items} fields={data.subject_fields} role={role} slug={slug} resource="subjects" setEditing={setEditing} remove={remove} labels={{name:'Subject',code:'Code',semester:'Semester',academic_year:'Academic Year'}} empty="No subjects have been added yet."/>}
    {data.result_items&&<ResourceRecords title="Student results" rows={data.result_items} fields={data.result_fields} role={role} slug={slug} resource="results" setEditing={setEditing} remove={remove} labels={{student:'Student',exam_name:'Exam',semester:'Semester',subject:'Subject',marks_obtained:'Marks',max_marks:'Out of',result_date:'Result Date',published:'Published'}} empty="No student results have been entered yet."/>}
  </>;
}
function ResourceRecords({title,rows,fields,role,slug,resource,setEditing,remove,labels,empty}) {return <section className="module-records"><div className="module-records-heading"><h2>{title}</h2><span className="record-count">{rows.length} record{rows.length===1?'':'s'}</span></div>{rows.length?<div className="module-record-grid">{rows.map(item=><article className="module-record-card" key={item.id}><span className="dashboard-label">{item.label}</span>{Object.entries(item.values).map(([key,value])=><div className="record-field" key={key}><span>{labels[key]||key.replaceAll('_',' ')}</span><p>{String(item.display?.[key]??value??'—')}</p></div>)}<div className="record-actions"><button className="record-edit-link" onClick={()=>setEditing({title:`Edit ${item.label}`,fields,initial:item.values,endpoint:`/api/${role}/modules/${slug}/${item.id}/?resource=${resource}`,method:'PUT'})}>Edit</button>{resource==='results'&&<button className="record-delete-button" onClick={()=>remove(`/api/${role}/modules/${slug}/${item.id}/?resource=${resource}`)}>Delete</button>}</div></article>)}</div>:<Empty text={empty}/>}</section>;}
function titleSingular(title){return ({'Manage Attendance':'attendance record','Manage Events':'event','Manage Exams & Results':'exam schedule','Manage Library':'book','Manage Notices':'notice','Manage Students':'student'})[title]||'record';}
function DataForm({fields=[],initial={},onSubmit,submit='Save',working=false}) {const [values,setValues]=useState(initial||{});useEffect(()=>setValues(initial||{}),[initial]);return <form className="module-form" onSubmit={onSubmit}>{fields.map(field=><Field key={field.name} field={field} value={values[field.name]??(field.type==='checkbox'?false:'')} onChange={(name,value)=>setValues(current=>({...current,[name]:value}))}/ >)}<button type="submit" className="button button-primary" disabled={working}>{working?'Saving…':submit} <span>↗</span></button></form>;}
function RecordCards({title,rows=[],columns=[],labels={},empty}) {return <section className="module-records">{title&&<h2>{title}</h2>}{rows?.length?<div className="module-record-grid">{rows.map((row,i)=><article className="module-record-card" key={row.id??i}><RecordValues values={row} columns={columns} labels={labels}/></article>)}</div>:<Empty text={empty}/>}</section>;}
function RecordValues({values,columns,labels={}}){return (columns||Object.keys(values)).map(k=>values[k]!==undefined&&<div className="record-field" key={k}><span>{labels[k]||k.replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase())}</span><p>{String(values[k]??'—')}</p></div>);}
function Empty({text}){return <div className="module-empty"><span>✧</span><p>{text}</p></div>;}

createRoot(document.getElementById('root')).render(<App/>);
