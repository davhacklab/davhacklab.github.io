# Assembles index.html for DHIVE v3 from the saved mark symbol and the page body below.
mark = open(".claude/ref/mark-symbol.txt", encoding="utf-8").read()

html = r'''<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta
      name="description"
      content="DHIVE, formerly DAV HackLab, is the free coding club run by students of DAV CPS Haridwar. Weekly hands-on sessions, a learning path from first webpage to shipped app, and a team to build with, for ages 15 to 21."
    />
    <meta name="theme-color" content="#020b12" />
    <title>DHIVE — the student coding club at DAV CPS Haridwar</title>
    <meta property="og:type" content="website" />
    <meta property="og:title" content="DHIVE, the student coding club at DAV CPS Haridwar" />
    <meta property="og:description" content="A free coding club run by students. Learn together, build real projects, ship them." />
    <meta property="og:url" content="https://davhacklab.github.io/" />
    <meta property="og:site_name" content="DHIVE" />
    <meta property="og:image" content="https://davhacklab.github.io/images/dhive/share.jpg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="Octavian, the DHIVE octopus, waving in a school of fish" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" type="image/svg+xml" href="images/dhive/favicon.svg" />
    <script>document.documentElement.classList.add("js");</script>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,300..800;1,14..32,400..600&display=swap"
      rel="stylesheet"
    />
    <link rel="preload" as="image" href="images/dhive/stage-2560.webp" fetchpriority="high" />
    <link rel="modulepreload" href="https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.min.js" crossorigin />
    <link rel="stylesheet" href="dhive.css" />
    <link rel="stylesheet" href="page-transitions.css" />
    <script src="page-transitions.js" defer></script>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js" defer></script>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/ScrollTrigger.min.js" defer></script>
    <script src="https://cdn.jsdelivr.net/npm/lenis@1.3.27/dist/lenis.min.js" defer></script>
    <script src="dhive.js" defer></script>
    <script src="hero-dive.js" defer></script>
    <script>if (!matchMedia("(prefers-reduced-motion: reduce)").matches) import("./hero-octo.js").catch(function () {});</script>
    <script src="dive.js" defer></script>
  </head>

  <body id="top">
    <svg width="0" height="0" style="position: absolute" aria-hidden="true">
      __MARK__
      <symbol id="i-arrow-right" viewBox="0 0 24 24"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></symbol>
      <symbol id="i-arrow-up-right" viewBox="0 0 24 24"><path d="M7 7h10v10" /><path d="M7 17 17 7" /></symbol>
      <symbol id="i-plus" viewBox="0 0 24 24"><path d="M5 12h14" /><path d="M12 5v14" /></symbol>
      <symbol id="i-menu" viewBox="0 0 24 24"><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" /></symbol>
      <symbol id="i-message" viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></symbol>
      <symbol id="i-thumbs-up" viewBox="0 0 24 24"><path d="M7 10v12" /><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" /></symbol>
      <symbol id="i-check" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /></symbol>
      <symbol id="i-heart" viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 2.9 4.5 6.4 4.5c2.1 0 3.9 1.2 5.6 3.4 1.7-2.2 3.5-3.4 5.6-3.4 3.5 0 5.5 3.7 4 7.2C19.5 16.4 12 21 12 21Z" /></symbol>
    </svg>

    <!-- Opening: a short descent while the page loads. Removed by script; hidden by CSS if script never runs. -->
    <div class="intro" aria-hidden="true">
      <div class="intro__inner">
        <svg class="intro__mark" viewBox="0 0 270.4 89.1"><use href="#mark" /></svg>
        <p class="intro__count"><span data-intro-count>0</span><i>%</i></p>
      </div>
    </div>

    <!-- The world: deep black abyss behind the lower sections -->
    <div class="world" aria-hidden="true">
      <div class="world__deep"></div>
      <div class="world__glow world__glow--a"></div>
      <div class="world__glow world__glow--b"></div>
      <div class="world__lamp"></div>
      <canvas class="world__snow"></canvas>
    </div>
    <canvas class="bubbles" aria-hidden="true"></canvas>

    <header class="nav">
      <a href="#top" class="brand" aria-label="DHIVE home">
        <svg class="brand__mark" viewBox="0 0 270.4 89.1" aria-hidden="true"><use href="#mark" /></svg>
        <span class="brand__word">DHIVE</span>
      </a>

      <nav class="nav__links cats" aria-label="Sections">
        <div class="cat">
          <a class="nav__top" href="#learn">Learn</a>
          <div class="cat__menu">
            <a href="#features"><b>What you get</b><span>Lessons, sessions, resources and a forum</span></a>
            <a href="#path"><b>Learning path</b><span>Four stages, beginner to innovator</span></a>
            <a href="resources.html"><b>Resource hub</b><span>Video courses and reading</span></a>
          </div>
        </div>
        <div class="cat">
          <a class="nav__top" href="#about">About</a>
          <div class="cat__menu">
            <a href="#story"><b>Our story</b><span>Why the club exists</span></a>
            <a href="#leadership"><b>The crew</b><span>Patrons and student leads</span></a>
            <a href="#faq"><b>FAQ</b><span>Common questions</span></a>
          </div>
        </div>
        <div class="cat">
          <a class="nav__top" href="#build">Build</a>
          <div class="cat__menu">
            <a href="#projects"><b>Featured projects</b><span>VoicePal, HerbaLens and Vrikshmitra</span></a>
            <a href="projects.html"><b>All projects</b><span>Everything members have shipped</span></a>
          </div>
        </div>
        <div class="cat">
          <a class="nav__top" href="#community">Community</a>
          <div class="cat__menu">
            <a href="community.html"><b>Forum</b><span>Ask, answer and pair up</span></a>
            <a href="#testimonials"><b>Members</b><span>What changed for them</span></a>
            <a href="events.html"><b>Events</b><span>Hackathons and weekly sessions</span></a>
          </div>
        </div>
      </nav>

      <div class="nav__auth">
        <a href="auth.html">Log in</a>
        <a class="nav__cta" href="auth.html">Join DHIVE</a>
      </div>

      <details class="menu" id="siteMenu">
        <summary aria-label="Menu"><svg class="i"><use href="#i-menu" /></svg></summary>
        <nav class="menu__panel" aria-label="All sections">
          <p class="menu__group">Learn</p>
          <a href="#features">What you get</a>
          <a href="#path">Learning path</a>
          <a href="resources.html">Resource hub</a>
          <p class="menu__group">About</p>
          <a href="#story">Our story</a>
          <a href="#leadership">The crew</a>
          <a href="#faq">FAQ</a>
          <p class="menu__group">Build</p>
          <a href="#projects">Featured projects</a>
          <a href="projects.html">All projects</a>
          <p class="menu__group">Community</p>
          <a href="community.html">Forum</a>
          <a href="#testimonials">Members</a>
          <a href="events.html">Events</a>
          <p class="menu__group">Account</p>
          <a href="auth.html">Log in</a>
          <a href="auth.html">Join DHIVE</a>
        </nav>
      </details>
    </header>

    <main>
      <!-- ================= HERO ================= -->
      <section class="hero sea dh" data-depth="0" aria-labelledby="hero-title">
        <div class="dh__pin">
          <!-- The explainer: the mascot and a school of 250 fish (hero-octo.js) -->
          <div class="octo" aria-hidden="true">
            <img class="octo__bg" src="images/dhive/stage-2560.webp" alt="" width="2560" height="1432" decoding="async" fetchpriority="high" />
            <svg class="octo__still" viewBox="0 0 222 204"></svg>
            <canvas data-bg="images/dhive/stage-2560.webp"></canvas>
          </div>

          <svg class="dh__ink" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <defs>
              <linearGradient id="dh-sea" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="900">
                <stop offset="0" stop-color="#083a5c" />
                <stop offset="0.5" stop-color="#062743" />
                <stop offset="1" stop-color="#04182b" />
              </linearGradient>
              <mask id="dh-mask" maskUnits="userSpaceOnUse" x="-60000" y="-60000" width="120000" height="120000">
                <rect x="-60000" y="-60000" width="120000" height="120000" fill="#fff" />
                <g class="dh__zoom"><text class="dh__text" x="70" y="600" font-size="430" fill="#000">DHIVE</text></g>
              </mask>
            </defs>
            <rect x="-60000" y="-60000" width="120000" height="120000" fill="url(#dh-sea)" mask="url(#dh-mask)" />
          </svg>

          <div class="dh__copy">
            <h1 class="dh__title" id="hero-title"><span class="sea__pre">Fearless to</span><span class="dh__sr"> DHIVE</span></h1>
            <div class="dh__foot">
              <p class="sea__lede">A free coding club run by the students of DAV CPS Haridwar. Learn together, build real projects, ship them.</p>
              <div class="sea__actions">
                <a href="auth.html" class="sea__join">Join DHIVE</a>
                <a href="#projects" class="sea__more">See what we build</a>
              </div>
              <p class="dh__scroll">Scroll to dive<span aria-hidden="true"></span></p>
            </div>
          </div>

          <div class="octo__say">
            <p class="say" data-beat="0"><b>Hi. I'm Octavian. <em>I have nine brains.</em></b><span>Octo for the arms, Davian for the school. One brain in my head and one in every arm.</span></p>
            <p class="say" data-beat="1"><b>DHIVE has <em>250.</em></b><span>We are the free coding club of DAV CPS Haridwar, run by its students. This is our school.</span></p>
            <p class="say" data-beat="2"><b>First we learn <em>to code.</em></b><span>Twelve languages, free lessons and live sessions, taught by students who learned it here.</span></p>
            <p class="say" data-beat="3"><b>Stuck? <em>Just ask.</em></b><span>A forum, weekly sessions and 30+ events so far. Nobody here debugs alone.</span></p>
            <p class="say" data-beat="4"><b>Then we build it, <em>and ship it.</em></b><span>45+ real projects so far. Websites, apps and tools that people actually use.</span></p>
            <p class="say" data-beat="5"><b>I have eight arms. <em>One is for you.</em></b><span>Nobody here started out knowing how. <a href="auth.html">Join DHIVE</a>, or keep swimming and look around.</span></p>
          </div>

        </div>
      </section>

      <!-- ================= OVERVIEW ================= -->
      <section class="overview" id="overview" aria-label="DHIVE at a glance">
        <dl class="wrap stats">
          <div class="stat"><dd><span data-count="250">250</span>+</dd><dt>Active members</dt></div>
          <div class="stat"><dd><span data-count="45">45</span>+</dd><dt>Projects built</dt></div>
          <div class="stat"><dd><span data-count="30">30</span>+</dd><dt>Events hosted</dt></div>
          <div class="stat"><dd><span data-count="12">12</span></dd><dt>Languages taught</dt></div>
        </dl>

        <div class="wrap directory">
          <div>
            <h3>Learn</h3>
            <p>Free lessons and a four-stage path, from your first program to leading projects.</p>
            <a href="#learn">Explore learning</a>
          </div>
          <div>
            <h3>Build</h3>
            <p>Real products designed, built and shipped by students, and room for yours.</p>
            <a href="#build">See the projects</a>
          </div>
          <div>
            <h3>Community</h3>
            <p>A forum, live sessions and events with students who help each other.</p>
            <a href="#community">Meet the community</a>
          </div>
        </div>
      </section>

      <div class="chapter" id="learn">
        <div class="chapter__bar"><div class="wrap">
          <p class="chapter__name">Learn</p>
          <nav aria-label="Learn"><a href="#features">What you get</a><a href="#path">Learning path</a><a href="resources.html">Resource hub</a></nav>
        </div></div>

      <!-- ================= MEMBERSHIP ================= -->
      <section class="kit" id="features" data-depth="5" aria-labelledby="features-title">
        <div class="wrap">
          <div class="head">
            <h2 class="h2" id="features-title">What you get <em>as a member</em></h2>
            <p class="lede">From fundamentals to advanced projects, all of it free and taught by students who learned it here.</p>
          </div>

          <div class="bento">
            <article class="panel panel--lessons">
              <div class="panel__text">
                <h3>Free coding lessons</h3>
                <p>Python, JavaScript, C++ and more through structured lessons, written by students for students.</p>
              </div>
              <div class="editor" aria-hidden="true">
                <p class="editor__tabs"><span class="is-on">hello.py</span><span>styles.css</span></p>
                <ol class="editor__code">
                  <li><b>def</b> greet(name):</li>
                  <li class="in">msg = f"Hello, {name}"</li>
                  <li class="in"><b>return</b> msg</li>
                  <li>&nbsp;</li>
                  <li>print(greet("DHIVE"))</li>
                </ol>
                <p class="editor__out"><span>Output</span>Hello, DHIVE</p>
              </div>
            </article>

            <article class="panel panel--sessions">
              <div class="live" aria-hidden="true">
                <p class="live__pill"><i></i>Live now</p>
                <p class="live__time" data-timer>00:42:17</p>
                <ul class="live__people">
                  <li style="--t: #ffc1c2">SK</li>
                  <li style="--t: #ffc95c">AR</li>
                  <li style="--t: #9cc8ff">MP</li>
                  <li style="--t: #7fe9ff">DS</li>
                  <li style="--t: #c9b6ff">+21</li>
                </ul>
              </div>
              <div class="panel__text">
                <h3>Hands-on sessions</h3>
                <p>Weekly live workshops where you build websites, bots and apps from start to finish instead of sitting through lectures.</p>
              </div>
            </article>

            <article class="panel panel--resources">
              <div class="panel__text">
                <h3>Learning resources</h3>
                <p>Tutorials, cheat sheets, project templates and video guides, sorted by skill level and always available.</p>
              </div>
              <ul class="library" aria-hidden="true">
                <li><b>Cheat sheet</b>CSS grid in one page</li>
                <li><b>Template</b>Your first portfolio site</li>
                <li><b>Video</b>Git in 20 minutes</li>
              </ul>
            </article>

            <article class="panel panel--forum">
              <div class="panel__text">
                <h3>Community forum</h3>
                <p>Ask when you get stuck, share solutions and learn from students who solved the same problem last term.</p>
              </div>
              <div class="thread-scene" aria-hidden="true">
                <p class="bubble bubble--q"><b>Dev S.</b>My Flask API works locally but crashes on Render. Help?</p>
                <p class="bubble"><b>Aarav R.</b>Check your start command. It needs gunicorn app:app</p>
                <p class="thread-scene__solved"><svg class="i"><use href="#i-check" /></svg>Marked as solved</p>
              </div>
            </article>
          </div>
        </div>
      </section>

      <!-- ================= LEARNING PATH ================= -->
      <section class="descent" id="path" aria-labelledby="path-title">
        <div class="wrap">
          <div class="head">
            <h2 class="h2" id="path-title">From zero to innovator <em>in four stages</em></h2>
            <p class="lede">A clear roadmap from your first program to leading projects that solve real problems. Every stage takes you a little deeper.</p>
          </div>

          <div class="descent__track">
            <div class="descent__line" aria-hidden="true"><i></i></div>
            <ol class="stages">
              <li class="stage" data-depth="10">
                <p class="stage__depth">01</p>
                <div class="stage__body">
                  <h3>Beginner</h3>
                  <p>Start with HTML, CSS and Python fundamentals. Build your first webpage and write your first programs with guided support.</p>
                  <div class="scene scene--html" aria-hidden="true">
                    <div class="scene__code"><span>&lt;h1&gt;Hi, I'm Saanvi&lt;/h1&gt;</span><span>&lt;p&gt;I make things.&lt;/p&gt;</span><span>&lt;button&gt;Say hello&lt;/button&gt;</span></div>
                    <div class="scene__page"><i class="pg-h"></i><i class="pg-p"></i><i class="pg-b"></i></div>
                  </div>
                </div>
              </li>
              <li class="stage" data-depth="25">
                <p class="stage__depth">02</p>
                <div class="stage__body">
                  <h3>Explorer</h3>
                  <p>Go deeper into JavaScript, APIs, databases and version control. Start working on small group projects.</p>
                  <div class="scene scene--api" aria-hidden="true">
                    <p class="scene__req"><b>GET</b> /api/events</p>
                    <div class="scene__json"><span>{</span><span class="in">"title": "Hack Night",</span><span class="in">"date": "Fri 6 pm",</span><span class="in">"seats": 40</span><span>}</span></div>
                    <p class="scene__status">200 OK</p>
                  </div>
                </div>
              </li>
              <li class="stage" data-depth="50">
                <p class="stage__depth">03</p>
                <div class="stage__body">
                  <h3>Builder</h3>
                  <p>Take on real projects. Build full-stack apps, contribute to open source and enter hackathons with your team.</p>
                  <div class="scene scene--git" aria-hidden="true">
                    <svg viewBox="0 0 240 90" class="scene__graph">
                      <path class="g-main" d="M14 60 H226" />
                      <path class="g-branch" d="M66 60 C86 60 86 22 106 22 H160 C180 22 180 60 198 60" />
                      <circle class="g-dot" cx="22" cy="60" r="6" style="--d: 0" />
                      <circle class="g-dot" cx="66" cy="60" r="6" style="--d: 1" />
                      <circle class="g-dot g-alt" cx="118" cy="22" r="6" style="--d: 2" />
                      <circle class="g-dot g-alt" cx="152" cy="22" r="6" style="--d: 3" />
                      <circle class="g-dot" cx="198" cy="60" r="7" style="--d: 4" />
                    </svg>
                    <p class="scene__commit">merge: login page ready for review</p>
                  </div>
                </div>
              </li>
              <li class="stage" data-depth="100">
                <p class="stage__depth">04</p>
                <div class="stage__body">
                  <h3>Innovator</h3>
                  <p>Lead projects, mentor newcomers and launch solutions that solve real problems.</p>
                  <div class="scene scene--mentor" aria-hidden="true">
                    <svg viewBox="0 0 240 90" class="scene__net">
                      <path class="n-line" d="M120 45 L42 18" style="--d: 0" />
                      <path class="n-line" d="M120 45 L40 72" style="--d: 1" />
                      <path class="n-line" d="M120 45 L200 18" style="--d: 2" />
                      <path class="n-line" d="M120 45 L202 72" style="--d: 3" />
                      <circle class="n-node" cx="42" cy="18" r="8" style="--d: 0" />
                      <circle class="n-node" cx="40" cy="72" r="8" style="--d: 1" />
                      <circle class="n-node" cx="200" cy="18" r="8" style="--d: 2" />
                      <circle class="n-node" cx="202" cy="72" r="8" style="--d: 3" />
                      <circle class="n-hub" cx="120" cy="45" r="13" />
                    </svg>
                    <p class="scene__check"><svg class="i"><use href="#i-check" /></svg>Session led, 4 newcomers</p>
                  </div>
                </div>
              </li>
            </ol>
          </div>
        </div>
      </section>

        <div class="band" aria-hidden="true">
          <div class="band__row"><span>Python</span><span>JavaScript</span><span>HTML and CSS</span><span>C++</span><span>Java</span><span>React</span><span>Node.js</span><span>Flutter</span><span>Python</span><span>JavaScript</span><span>HTML and CSS</span><span>C++</span><span>Java</span><span>React</span><span>Node.js</span><span>Flutter</span></div>
        </div>
      </div>

      <div class="chapter" id="about">
        <div class="chapter__bar"><div class="wrap">
          <p class="chapter__name">About</p>
          <nav aria-label="About"><a href="#story">Our story</a><a href="#leadership">The crew</a></nav>
        </div></div>

      <section class="about" id="story" data-depth="70" aria-labelledby="about-title">
        <div class="wrap">
          <div class="head">
            <h2 class="h2" id="about-title">It starts with a little <em>curiosity.</em></h2>
            <p class="lede">From your first line of code to launching a full project, DHIVE gives you the knowledge, mentorship and a team to make it happen. Every resource is free.</p>
          </div>
          <p class="statement" data-scrub>DHIVE is a student-run innovation community inside our school that bridges the gap between learning and creating. We believe every student can build something real.</p>
          <p class="about__tail">Web development, AI, mobile apps or IoT, there is a place for you here. Ask questions, share ideas and grow with people who are learning the same things.</p>
        </div>
      </section>

      <!-- ================= CREW ================= -->
      <section class="crew" id="leadership" data-depth="90" aria-labelledby="team-title">
        <div class="wrap">
          <div class="head">
            <h2 class="h2" id="team-title">The people <em>behind DHIVE</em></h2>
            <p class="lede">DHIVE started as one student idea. Teachers, school leaders and a lot of student builders turned it into a real club.</p>
          </div>

          <h3 class="crew__label">Patrons</h3>
          <ul class="patrons">
            <li class="person">
              <div class="person__photo"><img src="https://davim.ac.in/images/president.jpg" alt="Dr. Punam Suri" width="400" height="400" loading="lazy" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='images/davlogo.png';" /></div>
              <div class="person__text">
                <h4>Dr. Punam Suri</h4>
                <p class="person__role">Grand Patron</p>
                <p class="person__bio">Represents the wider DAV vision, institutional encouragement and long-term belief behind student-led innovation.</p>
              </div>
            </li>
            <li class="person">
              <div class="person__photo"><img src="images/dav-principal.jpg" alt="Manoj Kumar Kapil" width="1706" height="2560" loading="lazy" class="is-tall" onerror="this.onerror=null;this.src='images/davlogo.png';" /></div>
              <div class="person__text">
                <h4>Manoj Kumar Kapil</h4>
                <p class="person__role">Presiding Patron</p>
                <p class="person__bio">Provides the trust, school-level support and platform that let DHIVE grow as a serious initiative on campus.</p>
              </div>
            </li>
          </ul>

          <h3 class="crew__label">Student leadership</h3>
          <ul class="team">
            <li class="person">
              <div class="person__photo"><img src="images/ananye.png" alt="Ananye Tyagi" width="447" height="420" loading="lazy" onerror="this.onerror=null;this.src='images/avatar.png';" /></div>
              <div class="person__text">
                <h4>Ananye Tyagi</h4>
                <p class="person__role">President</p>
                <p class="person__bio">Sets the overall direction of DHIVE and keeps student initiatives aligned and moving.</p>
              </div>
            </li>
            <li class="person">
              <div class="person__photo"><img src="images/tejas-real.png" alt="Tejas Sharma" width="447" height="420" loading="lazy" onerror="this.onerror=null;this.src='images/tejas.png';" /></div>
              <div class="person__text">
                <h4>Tejas Sharma</h4>
                <p class="person__role">Head of UI/UX</p>
                <p class="person__bio">Shapes the visual language, interface decisions and overall experience, so DHIVE feels clear and considered.</p>
              </div>
            </li>
            <li class="person">
              <div class="person__photo"><img src="images/aviral.jpeg" alt="Aviral Tyagi" width="260" height="260" loading="lazy" onerror="this.onerror=null;this.src='images/avi.png';" /></div>
              <div class="person__text">
                <h4>Aviral Tyagi</h4>
                <p class="person__role">Head of Programming</p>
                <p class="person__bio">Drives the technical quality of DHIVE projects, sessions and product ideas, from concept to implementation.</p>
              </div>
            </li>
          </ul>
        </div>
      </section>

      </div>

      <div class="chapter" id="build">
        <div class="chapter__bar"><div class="wrap">
          <p class="chapter__name">Build</p>
          <nav aria-label="Build"><a href="#projects">Featured projects</a><a href="projects.html">All projects</a></nav>
        </div></div>

      <!-- ================= PROJECTS ================= -->
      <section class="dossier" id="projects" data-depth="120" aria-labelledby="projects-title">
        <div class="wrap">
          <div class="head">
            <h2 class="h2" id="projects-title">Built by DAVIANS, <em>for everyone</em></h2>
            <p class="lede">Products DHIVE members designed, built and shipped, from speech therapy to forest protection.</p>
          </div>

          <ul class="stack">
            <li class="card" style="--i: 0; --hue: #6fd0ff">
              <div class="card__info">
                <p class="card__index">01 / 03</p>
                <div class="card__logo"><img src="images/voicepal-logo.png" alt="" width="106" height="115" loading="lazy" /></div>
                <h3>VoicePal</h3>
                <p class="card__cat">Speech and language <span class="live-tag">Live</span></p>
                <p>A speech therapy platform that analyses phonemes in real time, gives feedback on each reading and tracks fluency progress over time.</p>
                <ul class="tags"><li>Speech recognition</li><li>NLP</li><li>Audio processing</li></ul>
                <a class="card__link" href="https://voicepal-pec.netlify.app/" target="_blank" rel="noopener noreferrer">Open VoicePal <svg class="i i-sm"><use href="#i-arrow-up-right" /></svg></a>
              </div>
              <figure class="card__shot"><img src="images/shots/voicepal.jpg" alt="VoicePal home page with a speech waveform" width="800" height="609" loading="lazy" /></figure>
            </li>
            <li class="card" style="--i: 1; --hue: #ffc95c">
              <div class="card__info">
                <p class="card__index">02 / 03</p>
                <div class="card__logo"><img src="images/HerbaLens.png" alt="" width="568" height="167" loading="lazy" /></div>
                <h3>HerbaLens</h3>
                <p class="card__cat">Botany and health <span class="live-tag">Live</span></p>
                <p>Identifies medicinal plants from a photo of a leaf, then shows their Ayurvedic properties and herbal remedies.</p>
                <ul class="tags"><li>Computer vision</li><li>Image classifier</li><li>Ayurvedic botany</li></ul>
                <a class="card__link" href="https://herballens.netlify.app/" target="_blank" rel="noopener noreferrer">Open HerbaLens <svg class="i i-sm"><use href="#i-arrow-up-right" /></svg></a>
              </div>
              <figure class="card__shot"><img src="images/shots/herbalens.jpg" alt="HerbaLens home page" width="800" height="596" loading="lazy" /></figure>
            </li>
            <li class="card" style="--i: 2; --hue: #9cc8ff">
              <div class="card__info">
                <p class="card__index">03 / 03</p>
                <div class="card__logo"><img src="images/vrikshmitra_logo.png" alt="" width="640" height="640" loading="lazy" /></div>
                <h3>Vrikshmitra</h3>
                <p class="card__cat">IoT and environment <span class="live-tag">Live</span></p>
                <p>A forest protection network that combines environmental sensors with geospatial risk models to spot fire conditions early and coordinate local conservation.</p>
                <ul class="tags"><li>IoT sensors</li><li>Telemetry</li><li>Risk modelling</li></ul>
                <a class="card__link" href="https://druva.netlify.app" target="_blank" rel="noopener noreferrer">Open Vrikshmitra <svg class="i i-sm"><use href="#i-arrow-up-right" /></svg></a>
              </div>
              <figure class="card__shot"><img src="images/shots/vrikshmitra.jpg" alt="Vrikshmitra home page with a drone on grass" width="800" height="599" loading="lazy" /></figure>
            </li>
          </ul>

          <div class="pitch">
            <div>
              <h3>Have a project in mind?</h3>
              <p>DHIVE gives student builders free cloud credits, collaborators and teacher mentorship.</p>
            </div>
            <div class="pitch__actions">
              <a href="projects.html#submitModal" class="glass-btn">Submit your build</a>
              <a href="projects.html" class="glass-btn glass-btn--solid">All projects <svg class="i i-sm"><use href="#i-arrow-up-right" /></svg></a>
            </div>
          </div>
        </div>
      </section>

      </div>

      <div class="chapter" id="community">
        <div class="chapter__bar"><div class="wrap">
          <p class="chapter__name">Community</p>
          <nav aria-label="Community"><a href="#testimonials">Members</a><a href="#events">Events</a></nav>
        </div></div>

      <!-- ================= COMMUNITY ================= -->
      <section class="together" id="together" data-depth="180" aria-labelledby="community-title">
        <div class="wrap together__text">
          <h2 class="together__title" id="community-title"><span>Nobody builds</span><em>alone.</em></h2>
          <div class="together__note">
            <p>Every member learns with a crew. Pair up on a project, help a newcomer, and finish things together.</p>
            <a href="community.html" class="glass-btn">Meet the community <svg class="i i-sm"><use href="#i-arrow-up-right" /></svg></a>
          </div>
        </div>
      </section>

      <!-- ================= TESTIMONIALS ================= -->
      <section class="testi" id="testimonials" data-depth="200" aria-labelledby="testi-title">
        <div class="wrap">
          <div class="head">
            <h2 class="h2" id="testi-title">What our members <em>say</em></h2>
            <p class="lede">Members on what changed after their first term.</p>
          </div>
          <ul class="quotes">
            <li><blockquote>DHIVE taught me my first programming language. Within 3 months, I built a working website and won a school hackathon. The community is incredibly supportive.</blockquote><p>DHIVE member</p></li>
            <li><blockquote>The hands-on sessions are the best part. You don't just learn theory — you actually build things. And when you get stuck, there's always someone in the forum ready to help.</blockquote><p>DHIVE member</p></li>
            <li><blockquote>I went from zero coding experience to leading a team project in under a year. DHIVE's learning path made everything feel achievable and fun.</blockquote><p>DHIVE member</p></li>
          </ul>
        </div>
      </section>

      <!-- ================= EVENTS ================= -->
      <section class="events" id="events" data-depth="230" aria-labelledby="events-title">
        <div class="wrap events__text">
          <h2 class="h2" id="events-title">What's <em>coming up</em></h2>
          <p class="lede">Hackathons, workshops and weekly sessions. The full calendar is on the events page, and you need to sign in to see every date.</p>
          <a href="events.html" class="glass-btn glass-btn--solid">Open events <svg class="i i-sm"><use href="#i-arrow-up-right" /></svg></a>
        </div>
      </section>

      </div>

      <!-- ================= FAQ ================= -->
      <section class="faq" id="faq" data-depth="260" aria-labelledby="faq-title">
        <div class="wrap faq__grid">
          <div class="faq__side">
            <h2 class="h2" id="faq-title">Questions <em>students ask</em></h2>
            <p class="lede">Short answers to the most common questions about DHIVE.</p>
          </div>
          <div class="faq__list">
            <details class="qa"><summary>Do I need prior coding experience to join?<svg class="i"><use href="#i-plus" /></svg></summary><p>No. DHIVE is for students at every level, from complete beginners to advanced coders. The learning path starts from scratch and guides you step by step.</p></details>
            <details class="qa"><summary>Is there a fee to join DHIVE?<svg class="i"><use href="#i-plus" /></svg></summary><p>No. DHIVE is free. Every resource, workshop, session and mentorship is free, because tech education should be open to every student.</p></details>
            <details class="qa"><summary>What programming languages do you teach?<svg class="i"><use href="#i-plus" /></svg></summary><p>Python, JavaScript, HTML and CSS, C++, Java, React, Node.js, Flutter and more. The curriculum changes with what members want to learn and what is in demand.</p></details>
            <details class="qa"><summary>How can I contribute or become a mentor?<svg class="i"><use href="#i-plus" /></svg></summary><p>Once you reach the Builder or Innovator stage, you can apply to become a peer mentor. You will guide newer members, create resources and lead sessions.</p></details>
            <details class="qa"><summary>Can I join if I'm from a different school?<svg class="i"><use href="#i-plus" /></svg></summary><p>For now DHIVE runs within our school. We are working on opening it to students from neighbouring schools, and updates will be posted on the community page.</p></details>
            <details class="qa"><summary>Why the name change from HackLab to DHIVE?<svg class="i"><use href="#i-plus" /></svg></summary><p>Same club, same people, new name. DHIVE is about diving deep into what you build, together. Your HackLab account keeps working.</p></details>
          </div>
        </div>
      </section>

      <!-- ================= JOIN ================= -->
      <section class="join" id="join" data-depth="300" aria-labelledby="join-title">
        <div class="join__inner">
          <h2 class="join__title" id="join-title">Ready to <em>dive in?</em></h2>
          <p class="join__lede">Join the students already learning and shipping projects with DHIVE. Membership is free.</p>
          <div class="join__actions">
            <a href="auth.html" class="glass-btn glass-btn--solid glass-btn--lg">Join DHIVE <svg class="i i-sm"><use href="#i-arrow-up-right" /></svg></a>
            <a href="auth.html" class="glass-btn glass-btn--lg">Log in</a>
          </div>
        </div>
      </section>
    </main>

    <footer class="footer">
      <div class="wrap footer__top">
        <p class="footer__about">A student innovation community at DAV CPS Haridwar, turning ideas into real projects. Formerly DAV HackLab.</p>
        <nav class="footer__col" aria-label="Learn">
          <h3>Learn</h3>
          <a href="#features">What you get</a>
          <a href="#path">Learning path</a>
          <a href="resources.html">Resource hub</a>
        </nav>
        <nav class="footer__col" aria-label="About">
          <h3>About</h3>
          <a href="#story">Our story</a>
          <a href="#leadership">The crew</a>
          <a href="#faq">FAQ</a>
        </nav>
        <nav class="footer__col" aria-label="Build">
          <h3>Build</h3>
          <a href="#projects">Featured projects</a>
          <a href="projects.html">All projects</a>
        </nav>
        <nav class="footer__col" aria-label="Community">
          <h3>Community</h3>
          <a href="community.html">Forum</a>
          <a href="#testimonials">Members</a>
          <a href="events.html">Events</a>
        </nav>
      </div>
      <p class="footer__word" aria-hidden="true"><svg viewBox="0 0 270.4 89.1"><use href="#mark" /></svg>DHIVE</p>
      <p class="wrap footer__bottom">© 2026 DHIVE. Built by students, for students.</p>
    </footer>

    <!-- The mascot: Octavian, DHIVE's octopus. Dresses for each section, reacts to the corals, can be picked up. -->
    <div class="mascot" data-mood="chill" data-wear="">
      <p class="mascot__say" aria-hidden="true"><span></span></p>
      <nav class="mascot__menu" aria-label="Quick links from Octavian" hidden>
        <p>Where to?</p>
        <a href="#learn">Learn something</a>
        <a href="#build">See what we build</a>
        <a href="#community">Meet people</a>
        <a href="auth.html">Join DHIVE</a>
      </nav>
      <button class="mascot__btn" type="button" aria-expanded="false" aria-label="Octavian, the DHIVE octopus. Press for quick links, or drag it around.">
        <svg class="mascot__svg" viewBox="0 0 222 204" aria-hidden="true">
          <defs>
            <radialGradient id="m-body" cx="36%" cy="26%" r="85%">
              <stop offset="0" stop-color="#a9d0ff" />
              <stop offset=".45" stop-color="#4f97ff" />
              <stop offset="1" stop-color="#1463f0" />
            </radialGradient>
            <linearGradient id="m-arm" gradientUnits="userSpaceOnUse" x1="0" y1="150" x2="0" y2="205">
              <stop offset="0" stop-color="#3f89ff" />
              <stop offset="1" stop-color="#1463f0" />
            </linearGradient>
          </defs>
          <g class="m-float">
            <g class="m-arm m-arm--1"><path d="M58 158C50 178 32 190 18 180C8 172 14 158 25 163" fill="none" stroke="url(#m-arm)" stroke-width="23" stroke-linecap="round" /><path d="M58 158C50 178 32 190 18 180C8 172 14 158 25 163" fill="none" stroke="#b9d8ff" stroke-width="5" stroke-linecap="round" stroke-dasharray="0.1 11" opacity=".75" /></g>
            <g class="m-arm m-arm--2"><path d="M82 166C78 188 66 200 52 195C44 192 45 182 54 182" fill="none" stroke="url(#m-arm)" stroke-width="23" stroke-linecap="round" /><path d="M82 166C78 188 66 200 52 195C44 192 45 182 54 182" fill="none" stroke="#b9d8ff" stroke-width="5" stroke-linecap="round" stroke-dasharray="0.1 11" opacity=".75" /></g>
            <g class="m-arm m-arm--3"><path d="M111 168C111 190 118 201 130 197C138 194 136 184 128 186" fill="none" stroke="url(#m-arm)" stroke-width="23" stroke-linecap="round" /><path d="M111 168C111 190 118 201 130 197C138 194 136 184 128 186" fill="none" stroke="#b9d8ff" stroke-width="5" stroke-linecap="round" stroke-dasharray="0.1 11" opacity=".75" /></g>
            <g class="m-arm m-arm--4"><path d="M140 166C146 188 158 200 172 194C180 190 178 180 169 182" fill="none" stroke="url(#m-arm)" stroke-width="23" stroke-linecap="round" /><path d="M140 166C146 188 158 200 172 194C180 190 178 180 169 182" fill="none" stroke="#b9d8ff" stroke-width="5" stroke-linecap="round" stroke-dasharray="0.1 11" opacity=".75" /></g>
            <g class="m-arm m-arm--5"><path d="M164 158C172 178 190 190 204 180C214 172 208 158 197 163" fill="none" stroke="url(#m-arm)" stroke-width="23" stroke-linecap="round" /><path d="M164 158C172 178 190 190 204 180C214 172 208 158 197 163" fill="none" stroke="#b9d8ff" stroke-width="5" stroke-linecap="round" stroke-dasharray="0.1 11" opacity=".75" /></g>
            <path class="m-body" d="M32 134C28 66 64 20 111 20s83 46 79 114c-2 30-36 40-79 40s-77-10-79-40Z" fill="url(#m-body)" />
            <path d="M52 78c8-28 30-44 56-48-22 14-36 34-41 62Z" fill="#fff" opacity=".4" />
            <circle cx="84" cy="48" r="4" fill="#fff" opacity=".55" />

            <g class="m-eyes">
              <g class="m-eye m-eye--l">
                <g class="m-pupil"><ellipse cx="79" cy="114" rx="13" ry="17" fill="#0b1630" /><circle cx="83" cy="107" r="5" fill="#fff" /><circle cx="75" cy="121" r="2.2" fill="#fff" /></g>
              </g>
              <g class="m-eye m-eye--r">
                <g class="m-pupil"><ellipse cx="143" cy="114" rx="13" ry="17" fill="#0b1630" /><circle cx="147" cy="107" r="5" fill="#fff" /><circle cx="139" cy="121" r="2.2" fill="#fff" /></g>
              </g>
            </g>
            <path class="m-arc" d="M60 118q19-26 38 0M124 118q19-26 38 0" fill="none" stroke="#0b1630" stroke-width="7" stroke-linecap="round" />
            <path class="m-closed" d="M60 112q19 18 38 0M124 112q19 18 38 0" fill="none" stroke="#0b1630" stroke-width="6" stroke-linecap="round" />
            <g class="m-loveeye" fill="#ff5c8d"><path transform="translate(79 112)" d="M0 17C-30 -2 -18 -26 0 -11C18 -26 30 -2 0 17Z" /><path transform="translate(143 112)" d="M0 17C-30 -2 -18 -26 0 -11C18 -26 30 -2 0 17Z" /></g>
            <g class="m-dizzyeye" fill="none" stroke="#0b1630" stroke-width="5" stroke-linecap="round"><g transform="translate(79 112)"><path d="M0 0c4-3 9 1 7 6c-3 7-15 6-16-3c-1-11 13-17 21-9c10 10 2 29-13 27" /></g><g transform="translate(143 112)"><path d="M0 0c4-3 9 1 7 6c-3 7-15 6-16-3c-1-11 13-17 21-9c10 10 2 29-13 27" /></g></g>

            <path class="m-mouth m-mouth--chill" d="M99 146q12 12 24 0" fill="none" stroke="#0b1630" stroke-width="4.5" stroke-linecap="round" />
            <path class="m-mouth m-mouth--happy" d="M95 143h32c-1 25-31 25-32 0Z" fill="#0b1630" />
            <ellipse class="m-mouth m-mouth--o" cx="111" cy="151" rx="8" ry="10" fill="#0b1630" />
            <path class="m-mouth m-mouth--wavy" d="M97 150q7-7 14 0t14 0" fill="none" stroke="#0b1630" stroke-width="4" stroke-linecap="round" />
            <ellipse class="m-cheek" cx="53" cy="142" rx="12" ry="7" fill="#ff7aa8" />
            <ellipse class="m-cheek" cx="169" cy="142" rx="12" ry="7" fill="#ff7aa8" />

            <g class="m-prop m-prop--cap">
              <path d="M76 34v22c22 10 48 10 70 0V34Z" fill="#0b1630" />
              <path d="M111 4 176 28 111 52 46 28Z" fill="#1b2b55" />
              <path d="M111 28 164 34v30" fill="none" stroke="#ffd166" stroke-width="4" stroke-linecap="round" />
              <circle cx="164" cy="68" r="7" fill="#ffd166" />
            </g>
            <g class="m-prop m-prop--headphones">
              <path d="M36 106C34 -4 188 -4 186 106" fill="none" stroke="#9fd4ff" stroke-width="11" stroke-linecap="round" />
              <rect x="22" y="90" width="28" height="48" rx="14" fill="#0b1630" /><rect x="172" y="90" width="28" height="48" rx="14" fill="#0b1630" />
              <rect x="28" y="100" width="7" height="28" rx="3.5" fill="#9fd4ff" /><rect x="187" y="100" width="7" height="28" rx="3.5" fill="#9fd4ff" />
            </g>
            <g class="m-prop m-prop--laptop"><g transform="translate(0 13)">
              <rect x="66" y="152" width="90" height="46" rx="6" fill="#e8f2ff" />
              <rect x="71" y="157" width="80" height="36" rx="3" fill="#0b1630" />
              <path d="M94 167l-9 8 9 8M128 167l9 8-9 8M116 164l-10 22" fill="none" stroke="#9fd4ff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
              <path d="M54 198h114l-6 8H60Z" fill="#c4d8f2" />
            </g></g>
            <g class="m-prop m-prop--glasses" fill="none" stroke="#ffd166" stroke-width="5">
              <circle cx="79" cy="113" r="30" /><circle cx="143" cy="113" r="30" /><path d="M109 108q2-6 4 0M49 108 36 100M173 108l13-8" />
            </g>
            <g class="m-prop m-prop--shades">
              <path d="M46 96h62v16c0 34-58 34-62 0ZM114 96h62l-0 16c-4 34-62 34-62 0Z" fill="#0b1630" />
              <path d="M104 101h14M46 101 32 96M176 101l14-5" stroke="#0b1630" stroke-width="6" />
              <path d="M58 104l16 0M126 104l16 0" stroke="#9fd4ff" stroke-width="5" stroke-linecap="round" />
            </g>
            <g class="m-prop m-prop--party">
              <path d="M113 -20 84 36c18 8 40 8 56 0Z" fill="#ffd166" />
              <path d="M100 5l28 12M91 22l40 15" stroke="#ff5c8d" stroke-width="6" />
              <circle cx="113" cy="-22" r="9" fill="#eef6ff" />
              <g class="m-confetti"><rect x="30" y="20" width="9" height="9" fill="#ffd166" /><rect x="190" y="34" width="8" height="12" fill="#ff5c8d" /><rect x="44" y="-6" width="7" height="11" fill="#9fd4ff" /><rect x="174" y="-2" width="10" height="7" fill="#eef6ff" /></g>
            </g>
            <g class="m-prop m-prop--hardhat">
              <path d="M62 46C64 4 158 4 160 46Z" fill="#ffd166" />
              <rect x="48" y="42" width="126" height="13" rx="6.5" fill="#f5b72f" />
              <rect x="103" y="8" width="16" height="36" rx="7" fill="#f5b72f" />
            </g>
            <g class="m-prop m-prop--leaf">
              <path d="M111 24C110 10 114 0 122 -6" fill="none" stroke="#2f9e62" stroke-width="5" stroke-linecap="round" />
              <path d="M122 -6c14-16 38-10 40 0-14 14-32 14-40 0Z" fill="#54d68f" />
              <path d="M112 8c-8-14-28-12-34-2 10 12 26 12 34 2Z" fill="#3fbd7a" />
            </g>
            <g class="m-prop m-prop--antenna">
              <path d="M111 24V-4" stroke="#0b1630" stroke-width="6" stroke-linecap="round" />
              <circle cx="111" cy="-10" r="9" fill="#68e8cc" />
              <g class="m-ping" fill="none" stroke="#68e8cc" stroke-width="4" stroke-linecap="round"><path d="M92-22q-10 12 0 24M130-22q10 12 0 24" /><path d="M78-30q-17 20 0 40M144-30q17 20 0 40" opacity=".55" /></g>
            </g>
            <g class="m-prop m-prop--friend">
              <g class="m-friend"><path d="M180 36c10-12 30-12 38 0-8 12-28 12-38 0Zm0 0-13-10v20Z" fill="#ffd166" /><circle cx="208" cy="33" r="3.5" fill="#0b1630" /></g>
            </g>
            <g class="m-prop m-prop--question">
              <path class="m-q" d="M176 8c2-16 28-16 28 1 0 11-14 10-14 22M190 44v1" fill="none" stroke="#ffd166" stroke-width="8" stroke-linecap="round" />
            </g>
          </g>
          <g class="m-zzz" fill="none" stroke="#d7e9ff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
            <path d="M172 52h14l-14 16h14" /><path d="M192 22h18l-18 20h18" />
          </g>
        </svg>
      </button>
      <div class="mascot__hearts" aria-hidden="true"></div>
      <button class="mascot__hide" type="button" aria-label="Hide the mascot"><svg class="i i-sm"><use href="#i-plus" /></svg></button>
    </div>
    <button class="mascot-show" type="button" hidden>Bring back Octavian</button>
  </body>
</html>
'''
open("index.html", "w", encoding="utf-8").write(html.replace("__MARK__", mark))
print("ok", len(html))
