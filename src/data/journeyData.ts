export type LandmarkCategory = 'project' | 'hub' | 'finale';

export interface LandmarkItem {
  id: string;
  title: string;
  shortLabel: string;
  subtitle: string;
  zone: string;
  category: LandmarkCategory;
  coords: [number, number];
  buildingOffset: [number, number];
  billboardOffset: [number, number];
  accentColor: string;
  techStack: string[];
  metrics: string[];
  summary: string;
  highlights: string[];
  githubUrl: string;
  gpRadioLine: string;
}

export interface TimelineMilestone {
  id: string;
  x: number;
  z: number;
  lane: string;
  title: string;
  tag: string;
  detail: string;
  accentColor: string;
}

export interface TrophyDef {
  id: number;
  label: string;
  x: number;
  z: number;
  hintY?: number;
}

export type AchievementId =
  | 'lights-out'
  | 'tifosi-swap'
  | 'overpass-flyer'
  | 'splash-zone'
  | 'purple-lap'
  | 'speed-demon'
  | 'time-traveler'
  | 'strike-master'
  | 'domino-architect'
  | 'campus-ace'
  | 'storm-chaser'
  | 'grand-champion';

export interface AchievementDef {
  id: AchievementId;
  title: string;
  description: string;
  accentColor: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'lights-out',
    title: 'Lights Out!',
    description: 'Smash through the VIJAY launch blocks on the Pulivendula grid.',
    accentColor: '#EF4444',
  },
  {
    id: 'tifosi-swap',
    title: 'Tifosi Swap',
    description: 'Swap between the Ducati L-Twin and Lotus/Scuderia F1 V8.',
    accentColor: '#D4AF37',
  },
  {
    id: 'overpass-flyer',
    title: 'Overpass Flyer',
    description: 'Drive across the Grand Circuit Figure-8 Overpass Flyover.',
    accentColor: '#F97316',
  },
  {
    id: 'splash-zone',
    title: 'Splash Zone',
    description: 'Wade directly through a shimmering turquoise lagoon.',
    accentColor: '#06B6D4',
  },
  {
    id: 'purple-lap',
    title: 'Purple Lap',
    description: 'Complete a timed lap across all 3 sectors of the F1 circuit.',
    accentColor: '#A855F7',
  },
  {
    id: 'speed-demon',
    title: 'Speed Demon',
    description: 'Break 175 KM/H through the NH-44 F1 Speed Trap.',
    accentColor: '#E10600',
  },
  {
    id: 'time-traveler',
    title: 'Time Traveler',
    description: 'Drive the entire Glowing Journey Timeline Boulevard.',
    accentColor: '#38BDF8',
  },
  {
    id: 'strike-master',
    title: 'Strike Master',
    description: 'Knock down pins at the SE Bowling Alley plaza.',
    accentColor: '#FB7185',
  },
  {
    id: 'domino-architect',
    title: 'Domino Architect',
    description: 'Topple the 18-tile curved Domino Chain in the SE Plaza.',
    accentColor: '#F59E0B',
  },
  {
    id: 'campus-ace',
    title: 'Campus Ace',
    description: 'Score a point on the NIIT University Volleyball Court.',
    accentColor: '#22C55E',
  },
  {
    id: 'storm-chaser',
    title: 'Storm Chaser',
    description: 'Experience both Dawn Rooster Call and Night Thunderstorm.',
    accentColor: '#6366F1',
  },
  {
    id: 'grand-champion',
    title: 'Grand Champion',
    description: 'Collect all 8 Golden Cups to unlock Lotus Black & Gold Livery.',
    accentColor: '#FACC15',
  },
];

export interface OwnerProfile {
  fullName: string;
  shortName: string;
  tagline: string;
  degree: string;
  university: string;
  hometown: string;
  email: string;
  githubUrl: string;
  githubHandle: string;
  linkedinUrl: string;
  plateNumber: string;
  targetRoles: string[];
}

export const OWNER_PROFILE: OwnerProfile = {
  fullName: 'Vijay Vardhan Reddy Yammanuru',
  shortName: 'Vijay',
  tagline: 'Data Science · AI/ML Engineering · Full-Stack MERN Builder',
  degree: 'B.Tech CSE (Data Science)',
  university: 'NIIT University, Neemrana, Rajasthan',
  hometown: 'Pulivendula, Andhra Pradesh',
  email: 'vijayvardhanreddyyammanuru@gmail.com',
  githubUrl: 'https://github.com/Vijayreddy080206',
  githubHandle: 'Vijayreddy080206',
  linkedinUrl: 'https://www.linkedin.com/in/vijay-vardhan-reddy-yammanuru/',
  plateNumber: 'AP 04 0802',
  targetRoles: [
    'Data Science',
    'Data Analytics',
    'AI/ML Engineering',
    'Full-Stack MERN',
  ],
};

// V6 Asymmetric 260x260 Layout: Left (-115..+5) F1 Circuit | Right (+10..+115) Explorer Sanctuary
export const LANDMARKS: LandmarkItem[] = [
  {
    id: 'f1-strategy',
    title: 'F1 MCTS Pit-Wall Strategy Engine & GP AI',
    shortLabel: 'F1 Strategy',
    subtitle: 'Monte Carlo Tree Search & Real-Time Telemetry Voice Race Engineer',
    zone: 'F1 Pit Straight',
    category: 'project',
    coords: [-4, 24],
    buildingOffset: [10, -4],
    billboardOffset: [3.2, 6.4],
    accentColor: '#E10600',
    techStack: ['Python', 'FastF1', 'MCTS', 'WebSockets', 'F1 24 Telemetry', 'Voice AI'],
    metrics: ['MCTS Pit-Window Rollouts', 'Live UDP Telemetry', 'Voice AI "GP"'],
    summary:
      'Pit-wall race strategy engine combining FastF1 historical pace models, Monte Carlo Tree Search pit-window rollouts, and "GP" — a real-time F1 24 telemetry voice race engineer tracking tyre wear, sector gaps, ERS, and weather shifts.',
    highlights: [
      'Evaluates undercut, overcut, and safety-car pit stop windows via Monte Carlo Tree Search under race stochasticity.',
      'Streams live F1 24 UDP telemetry over WebSockets to monitor tyre compound degradation, sector gaps, ERS energy, and weather.',
      'Integrates "GP", an interactive voice race engineer delivering crisp strategic radio calls directly during stints.',
    ],
    githubUrl: 'https://github.com/Vijayreddy080206',
    gpRadioLine: 'GP: Copy Vijay, box into the Pit Straight bay to inspect the F1 MCTS Strategy Engine.',
  },
  {
    id: 'hospital-ml',
    title: 'Hospital Readmission Prediction & Fairness ML',
    shortLabel: 'Med-Lab ML',
    subtitle: 'Clinical Readmission Risk Modeling & Subgroup Fairness Auditing',
    zone: 'NE Innovation Ridge',
    category: 'project',
    coords: [58, -50],
    buildingOffset: [-6, -9.5],
    billboardOffset: [-5.5, 5.2],
    accentColor: '#14B8A6',
    techStack: [
      'Python',
      'Scikit-learn',
      'Logistic Regression',
      'Decision Trees',
      'Random Forest',
      'Fairness Audit',
    ],
    metrics: ['RF Feature Selection', 'Subgroup Fairness Audit', 'Interpretable Triage'],
    summary:
      'Clinical machine learning workflow predicting hospital patient readmission risk while rigorously evaluating demographic subgroup fairness across age, gender, and race cohorts.',
    highlights: [
      'Built and compared Logistic Regression and Decision Tree models trained on Random Forest-selected clinical predictors.',
      'Audited demographic subgroup parity and error distributions to catch disparate readmission false-negative rates.',
      'Surfaced transparent feature attributions so healthcare practitioners can trace high-risk readmission drivers.',
    ],
    githubUrl: 'https://github.com/Vijayreddy080206',
    gpRadioLine: 'GP: Entering the NE Innovation Med-Lab — clinical fairness metrics look clean and balanced.',
  },
  {
    id: 'genai-rag',
    title: 'GenAI University Knowledge Assistant',
    shortLabel: 'GenAI RAG',
    subtitle: 'Production Microservice RAG Engine with PII Scrubbing & CI/CD',
    zone: 'NE Innovation Ridge',
    category: 'project',
    coords: [86, -44],
    buildingOffset: [9.5, -5.0],
    billboardOffset: [3.2, 6.2],
    accentColor: '#06B6D4',
    techStack: [
      'Gemini API',
      'ChromaDB',
      'PII Scrubbing',
      'FastAPI',
      'Express',
      'Nginx',
      'Docker',
      'Jenkins',
      'Google OAuth 2.0',
    ],
    metrics: ['18 Automated Tests', 'PII-Scrubbed RAG', 'Docker + Jenkins CI/CD'],
    summary:
      'Production-ready RAG assistant indexing university knowledge in ChromaDB with Gemini API synthesis, automated PII scrubbing, OAuth 2.0 security, and containerized microservices.',
    highlights: [
      'Grounds Gemini API answers in ChromaDB semantic retrieval with an automated PII scrubbing middleware layer.',
      'Architected clean microservices across FastAPI AI backend, Express gateway, Nginx proxy, and Google OAuth 2.0.',
      'Packaged with Docker and verified by 18 automated tests running inside a Jenkins CI/CD pipeline.',
    ],
    githubUrl: 'https://github.com/Vijayreddy080206',
    gpRadioLine: 'GP: Arrived at the GenAI Knowledge Dome — ChromaDB & Gemini microservices spinning cleanly.',
  },
  {
    id: 'youtube-agents',
    title: 'Multi-Agent YouTube Content Studio',
    shortLabel: 'YT Agents',
    subtitle: 'Cyclic LangGraph Multi-Agent Scriptwriting & Production Workflow',
    zone: 'NE Ridge Broadcast',
    category: 'project',
    coords: [72, -62],
    buildingOffset: [6.0, -9.5],
    billboardOffset: [-6.5, 4.5],
    accentColor: '#EF4444',
    techStack: ['LangGraph', 'Pydantic v2', 'FastAPI', 'SQLite', 'React 19'],
    metrics: ['Cyclic LangGraph', 'Pydantic v2 Schemas', 'SQLite Persistence'],
    summary:
      'Cyclic LangGraph multi-agent content studio automating YouTube research, script drafting, editorial critique, and production packaging with strict Pydantic v2 contracts.',
    highlights: [
      'Coordinates specialized research, scriptwriter, and critic agents in cyclic LangGraph state machines.',
      'Enforces deterministic structured handoffs using Pydantic v2 schemas backed by FastAPI and SQLite.',
      'Delivers an interactive React 19 studio interface to review agent revisions and finalize video scripts.',
    ],
    githubUrl: 'https://github.com/Vijayreddy080206',
    gpRadioLine: 'GP: NE Ridge Broadcast Studio ahead — LangGraph production agents are cycling.',
  },
  {
    id: 'ionic-pulse',
    title: 'Ionic Pulse UHNI Wealth MIS & Reconciliation Suite',
    shortLabel: 'Ionic Pulse',
    subtitle: 'Automated Multi-Custodian Portfolio Reconciliation & Power BI Suite',
    zone: 'East Lagoon Tech Island',
    category: 'project',
    coords: [86, -4],
    buildingOffset: [10.0, -5.0],
    billboardOffset: [3.2, 6.2],
    accentColor: '#3B82F6',
    techStack: ['Python', 'MySQL', 'Power BI', 'DAX', 'Excel Power Query'],
    metrics: ['UHNI Wealth MIS', 'Automated Reconciliation', 'DAX Executive KPIs'],
    summary:
      'Enterprise-grade wealth management information system and automated reconciliation pipeline built to unify UHNI custodian statements, MySQL ledgers, and Power BI executive reporting.',
    highlights: [
      'Automates cross-custodian transaction matching and break detection using Python and relational MySQL pipelines.',
      'Models complex AUM growth, yield attribution, and liquidity rollups using custom Power BI DAX measures.',
      'Eliminates manual spreadsheet friction with repeatable Excel Power Query ETL templates.',
    ],
    githubUrl: 'https://github.com/Vijayreddy080206',
    gpRadioLine: 'GP: Pull into the Ionic Pulse Tower bay on the East Tech Island!',
  },
  {
    id: 'hoshitha-boutique',
    title: 'Hoshitha Boutique (Full-Stack MERN)',
    shortLabel: 'Boutique MERN',
    subtitle: 'End-to-End MERN E-Commerce Platform Deployed on Vercel + Render',
    zone: 'East Lagoon Tech Island',
    category: 'project',
    coords: [98, 22],
    buildingOffset: [9.5, -4.5],
    billboardOffset: [2.8, 6.2],
    accentColor: '#F43F5E',
    techStack: ['React', 'Vite', 'Tailwind CSS', 'Node.js', 'Express', 'MongoDB', 'bcrypt'],
    metrics: ['Vercel + Render Live', 'bcrypt Auth', 'Full-Stack MERN'],
    summary:
      'Production full-stack MERN e-commerce storefront crafted for Hoshitha Boutique with modern catalog UX, secure bcrypt user authentication, and live cloud deployment.',
    highlights: [
      'Engineered responsive React + Vite + Tailwind CSS storefront paired with an Express & MongoDB REST backend.',
      'Secured user sessions and credentials with salted bcrypt password hashing and modular route guards.',
      'Deployed full-stack production pipelines seamlessly across Vercel (frontend) and Render (API).',
    ],
    githubUrl: 'https://github.com/Vijayreddy080206',
    gpRadioLine: 'GP: Hoshitha Boutique storefront — React + MongoDB live right beside the 5x5 Neural Floor.',
  },
  {
    id: 'tiffin-skills',
    title: 'South Indian Tiffin Stall — Technical Stack',
    shortLabel: 'Tiffin Skills',
    subtitle: 'Full Engineering Menu: Data Science, AI Agents & Full-Stack Web',
    zone: 'Pulivendula South Courtyard',
    category: 'hub',
    coords: [40, 84],
    buildingOffset: [10.0, -2.0],
    billboardOffset: [-2.0, 6.4],
    accentColor: '#F59E0B',
    techStack: [
      'Python',
      'SQL (MySQL/SQLite)',
      'TypeScript',
      'JavaScript',
      'React 19',
      'Node.js',
      'Express',
      'FastAPI',
      'MongoDB',
      'Power BI',
      'DAX',
      'Three.js',
      'Docker',
      'Jenkins',
      'LangGraph',
      'Scikit-learn',
      'Git',
    ],
    metrics: ['17+ Core Tools', 'Data · AI · MERN', 'Full Production Stack'],
    summary:
      'Hot off the tawa in Pulivendula’s South Courtyard: Vijay’s complete technical toolkit spanning data science, ML fairness, multi-agent RAG systems, interactive 3D WebGL, and containerized cloud delivery.',
    highlights: [
      'Languages & Data: Python, SQL (MySQL / SQLite), TypeScript, JavaScript, DAX, Excel Power Query.',
      'AI / ML & Analytics: Scikit-learn, LangGraph, Gemini API, ChromaDB, FastF1, Power BI, Pydantic v2.',
      'Full-Stack & Infra: React 19, Node.js, Express, FastAPI, MongoDB, Three.js, Docker, Jenkins, Nginx, Git.',
    ],
    githubUrl: 'https://github.com/Vijayreddy080206',
    gpRadioLine: 'GP: Quick fuel stop at the South Indian Tiffin Stall — full tech stack ready to inspect.',
  },
  {
    id: 'dhaba-certs',
    title: 'NH-44 Highway Dhaba — Research & Certifications',
    shortLabel: 'Dhaba Certs',
    subtitle: 'IEEE Deep Learning Cryptanalysis Paper, Certs & 200k+ Row Analytics',
    zone: 'SE Fun & Culture Peninsula',
    category: 'hub',
    coords: [62, 56],
    buildingOffset: [-9.5, -3.5],
    billboardOffset: [-3.0, 6.2],
    accentColor: '#EA580C',
    techStack: [
      'IEEE Co-Author',
      'S-DES / S-AES / S-SPECK',
      'Google AI Essentials',
      'TATA Data Vis (Forage)',
      'IPL Analytics (200k+ Rows)',
    ],
    metrics: ['IEEE Conference Paper', '200k+ IPL Rows', 'Verified Credentials'],
    summary:
      'Stop by the illuminated NH-44 Highway Dhaba for peer-reviewed deep learning research on lightweight block ciphers, industry certifications, and large-scale IPL sports analytics.',
    highlights: [
      'IEEE Conference Paper Co-Author: "Deep Learning Based Cryptanalysis of Lightweight Block Ciphers" — benchmarked neural models on S-DES, S-AES, and S-SPECK.',
      'Completed Google AI Essentials and the TATA Data Visualisation Simulation (Forage) for executive BI storytelling.',
      'Built an end-to-end IPL Analytics Dashboard analyzing 200,000+ ball-by-ball rows across the 2008–2023 seasons.',
    ],
    githubUrl: 'https://github.com/Vijayreddy080206',
    gpRadioLine: 'GP: Pulling into NH-44 Highway Dhaba — IEEE cryptanalysis research & certifications ahead.',
  },
  {
    id: 'coffee-leadership',
    title: 'Filter Coffee Pavilion — Campus Leadership',
    shortLabel: 'Leadership',
    subtitle: 'Governance, Athletics & Operations Leadership at NIIT University',
    zone: 'SE Fun & Culture Peninsula',
    category: 'hub',
    coords: [92, 56],
    buildingOffset: [9.5, -3.5],
    billboardOffset: [2.8, 6.2],
    accentColor: '#D97706',
    techStack: [
      'Election Head',
      'ELC Coordinator',
      'Volleyball Captain',
      'siNUsoid Operations Core',
      'NU Cenesta Lead Volunteer',
    ],
    metrics: ['Campus Election Head', 'Volleyball Captain', 'siNUsoid Ops Core'],
    summary:
      'Strong filter coffee and strong team leadership: leading student governance, captaining university volleyball squads, and executing large-scale tech fest logistics.',
    highlights: [
      'Election Head & Electoral Literacy Club (ELC) Coordinator at NIIT University — led campus elections and voter literacy initiatives.',
      'Volleyball Team Captain & Coordinator — drove team selection, tactical drills, and competitive inter-university tournaments.',
      'Operations Core for siNUsoid Tech Fest & Lead Volunteer at NU Cenesta — orchestrated multi-day event execution.',
    ],
    githubUrl: 'https://github.com/Vijayreddy080206',
    gpRadioLine: 'GP: Fresh filter coffee on the SE Peninsula — check out Vijay’s leadership telemetry.',
  },
  {
    id: 'niit-arch',
    title: 'NIIT University Neemrana — Resume & Contact',
    shortLabel: 'NIIT & CV',
    subtitle: 'B.Tech CSE (Data Science) · Connect, Download CV & Play Volleyball',
    zone: 'North-Center Summit Plaza',
    category: 'finale',
    coords: [22, -74],
    buildingOffset: [4.0, -12.0],
    billboardOffset: [-7.5, 4.0],
    accentColor: '#22C55E',
    techStack: ['Data Science', 'Data Analytics', 'AI/ML Engineering', 'Full-Stack MERN'],
    metrics: ['NIIT University', 'AP 04 → Rajasthan', 'Open for Roles'],
    summary:
      'Checkered flag at NIIT University, Neemrana! Connect with Vijay for Data Science, Data Analytics, AI/ML Engineering, or Full-Stack MERN roles, switch to the printable 2D CV, or smash the volleyball beside the summit plaza.',
    highlights: [
      'B.Tech CSE (Data Science) at NIIT University, Neemrana, Rajasthan — originally from Pulivendula, Andhra Pradesh.',
      'Targeting high-ownership Data Science, Data Analytics, AI/ML Engineering, and Full-Stack MERN engineering roles.',
      'Drive onto the adjacent Volleyball Court beside the campus arch to rally balls over the net!',
    ],
    githubUrl: 'https://github.com/Vijayreddy080206',
    gpRadioLine: 'GP: Checkered flag at NIIT University Neemrana! Open the finale drawer or hit the volleyball court.',
  },
];

// 3-Lane Luminous Journey Timeline Boulevard ([+30, +48] -> [+30, -14])
export const TIMELINE_MILESTONES: TimelineMilestone[] = [
  {
    id: 'tl-roots',
    x: 30,
    z: 48,
    lane: 'ROOTS & EDUCATION',
    title: 'PULIVENDULA, AP — ROOTS',
    tag: 'ORIGIN · AP 04',
    detail: 'Hometown foundation in Andhra Pradesh',
    accentColor: '#F59E0B',
  },
  {
    id: 'tl-niit',
    x: 30,
    z: 36,
    lane: 'ROOTS & EDUCATION',
    title: 'NIIT UNIVERSITY — B.TECH CSE (DATA SCIENCE)',
    tag: 'EDUCATION',
    detail: 'Neemrana, Rajasthan · ML Fairness, Big Data & Systems',
    accentColor: '#06B6D4',
  },
  {
    id: 'tl-ieee',
    x: 30,
    z: 24,
    lane: 'AI & DATA ENGINEERING',
    title: 'IEEE CONFERENCE PAPER — DL CRYPTANALYSIS',
    tag: 'RESEARCH',
    detail: 'Neural cryptanalysis benchmarked on S-DES, S-AES & S-SPECK',
    accentColor: '#3B82F6',
  },
  {
    id: 'tl-ai',
    x: 30,
    z: 12,
    lane: 'AI & DATA ENGINEERING',
    title: 'GENAI RAG · LANGGRAPH · IONIC PULSE',
    tag: 'SYSTEMS & AI',
    detail: 'Production multi-agent pipelines, UHNI BI & CI/CD',
    accentColor: '#14B8A6',
  },
  {
    id: 'tl-leadership',
    x: 30,
    z: 0,
    lane: 'LEADERSHIP & RACING DNA',
    title: 'ELC ELECTION HEAD & VOLLEYBALL CAPTAIN',
    tag: 'LEADERSHIP',
    detail: 'Campus governance, athletics & siNUsoid Ops Core',
    accentColor: '#F43F5E',
  },
  {
    id: 'tl-2026',
    x: 30,
    z: -12,
    lane: 'LEADERSHIP & RACING DNA',
    title: 'F1 MCTS STRATEGY ENGINE · TARGET ROLES',
    tag: 'RACING DNA',
    detail: 'Open for Data Science, AI/ML & Full-Stack MERN',
    accentColor: '#22C55E',
  },
];

// 8 Hidden Golden Trophies across the Asymmetric 260x260 World -> Unlocks Lotus Black & Gold Livery
export const CHAMPIONSHIP_TROPHIES: TrophyDef[] = [
  { id: 0, label: 'Overpass Flyover Cup', x: -56, z: -28, hintY: 3.9 },
  { id: 1, label: 'NW Infield Lagoon Trophy', x: -78, z: -56 },
  { id: 2, label: 'SW Oasis Lagoon Cup', x: -40, z: 38 },
  { id: 3, label: 'Timeline North Bridge Trophy', x: 30, z: -32, hintY: 1.5 },
  { id: 4, label: 'East Timber Bridge Trophy', x: 76, z: 32, hintY: 1.4 },
  { id: 5, label: 'Central River Lagoon Cup', x: 56, z: 14 },
  { id: 6, label: 'SE Bowling Strike Trophy', x: 84, z: 54 },
  { id: 7, label: 'NIIT Convocation Cup', x: 32, z: -84 },
];

export const SKILLS_GROUPS = [
  {
    label: 'Languages & Databases',
    items: ['Python', 'SQL', 'MySQL', 'SQLite', 'TypeScript', 'JavaScript', 'MongoDB'],
  },
  {
    label: 'Data Science, AI & BI',
    items: ['Scikit-learn', 'LangGraph', 'Gemini API', 'ChromaDB', 'Pydantic v2', 'FastF1', 'Power BI', 'DAX', 'Excel Power Query'],
  },
  {
    label: 'Full-Stack & 3D Web',
    items: ['React 19', 'Node.js', 'Express', 'FastAPI', 'Tailwind CSS', 'Three.js', 'WebSockets'],
  },
  {
    label: 'DevOps & Engineering',
    items: ['Docker', 'Jenkins', 'Nginx', 'Google OAuth 2.0', 'Git', 'Automated Testing'],
  },
];

// Exact V6 Hero Coordinates
export const SPAWN_COORDS: [number, number, number] = [16, 0.95, 82];
export const LAUNCH_GANTRY_COORDS: [number, number] = [16, 74];
export const VIJAY_LETTERS_COORDS: [number, number] = [16, 67];
export const START_FINISH_COORDS: [number, number] = [-14, 46];
export const SPEED_TRAP_COORDS: [number, number] = [-14, 14];
export const PIT_SWAP_COORDS: [number, number] = [-24, 24];
export const DRIFT_SKIDPAD_CENTER: [number, number] = [-78, 18];
export const BOWLING_CENTER: [number, number] = [76, 62];
export const DOMINO_CENTER: [number, number] = [76, 74];
export const NEURAL_MATRIX_CENTER: [number, number] = [88, 14];
export const VOLLEYBALL_CENTER: [number, number] = [44, -82];
