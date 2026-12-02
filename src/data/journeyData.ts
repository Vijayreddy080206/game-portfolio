export type LandmarkCategory = 'project' | 'hub' | 'finale';

export interface LandmarkItem {
  id: string;
  title: string;
  shortLabel: string;
  subtitle: string;
  zone: string;
  category: LandmarkCategory;
  /** Dedicated stone pull-off parking bay center [x, z] */
  coords: [number, number];
  /** Offset from pad coords to building center [dx, dz] */
  buildingOffset: [number, number];
  /** Offset from pad coords to 3D in-world billboard [dx, dz] */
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
  hintY?: number; // Override Y for overpass/bridges
}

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

export const LANDMARKS: LandmarkItem[] = [
  {
    id: 'f1-strategy',
    title: 'F1 MCTS Pit-Wall Strategy Engine & GP AI',
    shortLabel: 'F1 Strategy',
    subtitle: 'Monte Carlo Tree Search & Real-Time Telemetry Voice Race Engineer',
    zone: 'Center Pit Lane',
    category: 'project',
    coords: [12, 20],
    buildingOffset: [9.5, -4],
    billboardOffset: [2.5, 6.2],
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
    gpRadioLine: 'GP: Copy Vijay, box into the East Pit Bay to inspect the F1 MCTS Strategy Engine.',
  },
  {
    id: 'hospital-ml',
    title: 'Hospital Readmission Prediction & Fairness ML',
    shortLabel: 'Med-Lab ML',
    subtitle: 'Clinical Readmission Risk Modeling & Subgroup Fairness Auditing',
    zone: 'Center-West Med-Lab',
    category: 'project',
    coords: [-16, -4],
    buildingOffset: [0, -9.0],
    billboardOffset: [5.5, 4.2],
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
    gpRadioLine: 'GP: Entering Center-West Med-Lab — clinical fairness metrics look clean and balanced.',
  },
  {
    id: 'genai-rag',
    title: 'GenAI University Knowledge Assistant',
    shortLabel: 'GenAI RAG',
    subtitle: 'Production Microservice RAG Engine with PII Scrubbing & CI/CD',
    zone: 'West Knowledge Dome',
    category: 'project',
    coords: [-64, -10],
    buildingOffset: [0, -9.5],
    billboardOffset: [-7.5, 4.2],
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
    gpRadioLine: 'GP: Arrived at the West Knowledge Dome — drive over the 5x5 Neural Matrix nearby!',
  },
  {
    id: 'youtube-agents',
    title: 'Multi-Agent YouTube Content Studio',
    shortLabel: 'YT Agents',
    subtitle: 'Cyclic LangGraph Multi-Agent Scriptwriting & Production Workflow',
    zone: 'North-West Studio',
    category: 'project',
    coords: [-62, -56],
    buildingOffset: [-4.0, -9.0],
    billboardOffset: [6.2, 4.2],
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
    gpRadioLine: 'GP: Inside the North-West F1 Infield Studio — LangGraph production agents are cycling.',
  },
  {
    id: 'ionic-pulse',
    title: 'Ionic Pulse UHNI Wealth MIS & Reconciliation Suite',
    shortLabel: 'Ionic Pulse',
    subtitle: 'Automated Multi-Custodian Portfolio Reconciliation & Power BI Suite',
    zone: 'East Financial District',
    category: 'project',
    coords: [82, -26],
    buildingOffset: [9.5, -6.5],
    billboardOffset: [3.0, 5.8],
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
    gpRadioLine: 'GP: Pull into the Ionic Pulse bay to inspect the UHNI Wealth MIS & Reconciliation Suite.',
  },
  {
    id: 'hoshitha-boutique',
    title: 'Hoshitha Boutique (Full-Stack MERN)',
    shortLabel: 'Boutique MERN',
    subtitle: 'End-to-End MERN E-Commerce Platform Deployed on Vercel + Render',
    zone: 'North-East Market',
    category: 'project',
    coords: [72, -62],
    buildingOffset: [9.0, -6.0],
    billboardOffset: [3.0, 5.8],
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
    gpRadioLine: 'GP: North-East Market sector — Hoshitha Boutique MERN stack is live in production.',
  },
  {
    id: 'tiffin-skills',
    title: 'South Indian Tiffin Stall — Technical Stack',
    shortLabel: 'Tiffin Skills',
    subtitle: 'Full Engineering Menu: Data Science, AI Agents & Full-Stack Web',
    zone: 'South Pulivendula Courtyard',
    category: 'hub',
    coords: [14, 84],
    buildingOffset: [-9.0, 0],
    billboardOffset: [6.5, 2.0],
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
    zone: 'West Coastal Bluff',
    category: 'hub',
    coords: [-94, 42],
    buildingOffset: [-8.5, -3.5],
    billboardOffset: [-2.5, 6.2],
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
    title: 'Filter Coffee Stand — Campus Leadership',
    shortLabel: 'Leadership',
    subtitle: 'Governance, Athletics & Operations Leadership at NIIT University',
    zone: 'East-South Kiosk',
    category: 'hub',
    coords: [86, 46],
    buildingOffset: [9.0, -4.0],
    billboardOffset: [2.5, 6.2],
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
    gpRadioLine: 'GP: Fresh filter coffee on the East-South bend — check out Vijay’s leadership telemetry.',
  },
  {
    id: 'niit-arch',
    title: 'NIIT University Neemrana — Resume & Contact',
    shortLabel: 'NIIT & CV',
    subtitle: 'B.Tech CSE (Data Science) · Connect, Download CV & Play Volleyball',
    zone: 'Aravalli Campus Plaza',
    category: 'finale',
    coords: [16, -70],
    buildingOffset: [10.0, -10.0],
    billboardOffset: [-6.0, 4.0],
    accentColor: '#22C55E',
    techStack: ['Data Science', 'Data Analytics', 'AI/ML Engineering', 'Full-Stack MERN'],
    metrics: ['NIIT University', 'AP 04 → Rajasthan', 'Open for Roles'],
    summary:
      'Checkered flag at NIIT University, Neemrana! Connect with Vijay for Data Science, Data Analytics, AI/ML Engineering, or Full-Stack MERN roles, switch to the printable 2D CV, or smash the voxel volleyball beside the river.',
    highlights: [
      'B.Tech CSE (Data Science) at NIIT University, Neemrana, Rajasthan — originally from Pulivendula, Andhra Pradesh.',
      'Targeting high-ownership Data Science, Data Analytics, AI/ML Engineering, and Full-Stack MERN engineering roles.',
      'Drive onto the adjacent Voxel Volleyball Court beside the campus plaza to rally balls over the net!',
    ],
    githubUrl: 'https://github.com/Vijayreddy080206',
    gpRadioLine: 'GP: Checkered flag at NIIT University Neemrana! Open the finale drawer or hit the volleyball court.',
  },
];

export const TIMELINE_MILESTONES: TimelineMilestone[] = [
  {
    id: 'tl-roots',
    x: 34,
    z: 50,
    title: 'PULIVENDULA, AP — ROOTS',
    tag: 'ORIGIN · AP 04',
    detail: 'Hometown foundation in Andhra Pradesh',
    accentColor: '#F59E0B',
  },
  {
    id: 'tl-niit',
    x: 34,
    z: 40,
    title: 'NIIT UNIVERSITY — B.TECH CSE (DATA SCIENCE)',
    tag: 'EDUCATION',
    detail: 'Neemrana, Rajasthan · Analytics, ML & Systems',
    accentColor: '#06B6D4',
  },
  {
    id: 'tl-ieee',
    x: 34,
    z: 30,
    title: 'IEEE CONFERENCE PAPER — DEEP LEARNING CRYPTANALYSIS',
    tag: 'RESEARCH',
    detail: 'Neural cryptanalysis on S-DES, S-AES & S-SPECK',
    accentColor: '#3B82F6',
  },
  {
    id: 'tl-leadership',
    x: 34,
    z: 20,
    title: 'ELC ELECTION HEAD & VOLLEYBALL CAPTAIN',
    tag: 'LEADERSHIP',
    detail: 'Student governance & inter-university athletics',
    accentColor: '#F43F5E',
  },
  {
    id: 'tl-sinusoid',
    x: 34,
    z: 10,
    title: 'SI-NUSOID TECH FEST OPERATIONS CORE',
    tag: 'OPERATIONS',
    detail: 'Large-scale fest logistics & NU Cenesta Lead',
    accentColor: '#EC4899',
  },
  {
    id: 'tl-2026',
    x: 34,
    z: 0,
    title: 'DATA SCIENCE · AI/ML · FULL-STACK 2026',
    tag: 'TARGET ROLES',
    detail: 'Ready for high-ownership engineering teams',
    accentColor: '#22C55E',
  },
];

export const CHAMPIONSHIP_TROPHIES: TrophyDef[] = [
  { id: 0, label: 'Overpass Apex Cup', x: -44, z: -34, hintY: 4.38 },
  { id: 1, label: 'SW Oasis Cove Trophy', x: -64, z: 48 },
  { id: 2, label: 'Cable Bridge Crest Trophy', x: 26, z: -24, hintY: 1.48 },
  { id: 3, label: 'Timber Bridge Crest Trophy', x: 70, z: -4, hintY: 1.38 },
  { id: 4, label: 'SE Coconut Lagoon Cup', x: 52, z: 54 },
  { id: 5, label: 'Bowling Strike Trophy', x: 64, z: 22 },
  { id: 6, label: 'Lookout Jump Trophy', x: -84, z: 10 },
  { id: 7, label: 'NIIT Convocation Cup', x: 26, z: -74 },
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

export const PIT_SWAP_COORDS: [number, number] = [11, 34];
export const SPEED_TRAP_COORDS: [number, number] = [2, 24];
export const START_FINISH_COORDS: [number, number] = [2, 58];
export const LAUNCH_GANTRY_COORDS: [number, number] = [2, 62];
export const SPAWN_COORDS: [number, number, number] = [2, 0.95, 70];
export const NEURAL_MATRIX_CENTER: [number, number] = [-64, 2.0];
export const VOLLEYBALL_CENTER: [number, number] = [48, -70];
export const BOWLING_CENTER: [number, number] = [56, 30];
export const DOMINO_CENTER: [number, number] = [56, 42];
