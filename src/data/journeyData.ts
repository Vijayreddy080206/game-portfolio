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
    coords: [16.8, 4],
    buildingOffset: [10.4, 0],
    billboardOffset: [2.2, 6.2],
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
    coords: [-25, 6.5],
    buildingOffset: [0, -7.8],
    billboardOffset: [5.4, -1.6],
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
    coords: [-59.5, -4],
    buildingOffset: [-8.8, 0],
    billboardOffset: [-2.2, 5.4],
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
    gpRadioLine: 'GP: Arrived at the West Knowledge Dome — ChromaDB vectors and PII shields active.',
  },
  {
    id: 'youtube-agents',
    title: 'Multi-Agent YouTube Content Studio',
    shortLabel: 'YT Agents',
    subtitle: 'Cyclic LangGraph Multi-Agent Scriptwriting & Production Workflow',
    zone: 'North-West Studio',
    category: 'project',
    coords: [-56.5, -44],
    buildingOffset: [-8.8, 0],
    billboardOffset: [-2.2, 5.4],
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
    gpRadioLine: 'GP: Passing North-West Studio across the river — LangGraph production agents are cycling.',
  },
  {
    id: 'ionic-pulse',
    title: 'Ionic Pulse UHNI Wealth MIS & Reconciliation Suite',
    shortLabel: 'Ionic Pulse',
    subtitle: 'Automated Multi-Custodian Portfolio Reconciliation & Power BI Suite',
    zone: 'East Financial District',
    category: 'project',
    coords: [59.5, 0],
    buildingOffset: [11.0, -7.0],
    billboardOffset: [3.2, 5.2],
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
    coords: [61.5, -34],
    buildingOffset: [9.5, -4.5],
    billboardOffset: [3.2, 6.2],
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
    zone: 'South-West Courtyard',
    category: 'hub',
    coords: [-25, 59.5],
    buildingOffset: [0, 8.2],
    billboardOffset: [5.4, 1.4],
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
      'Hot off the tawa in Pulivendula’s South-West Courtyard: Vijay’s complete technical toolkit spanning data science, ML fairness, multi-agent RAG systems, interactive 3D WebGL, and containerized cloud delivery.',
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
    zone: 'West-South Dhaba',
    category: 'hub',
    coords: [-59.5, 26],
    buildingOffset: [-8.8, 0],
    billboardOffset: [-2.2, 5.4],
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
    coords: [59.5, 26],
    buildingOffset: [8.8, 0],
    billboardOffset: [2.2, 5.4],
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
    coords: [-9.5, -59],
    buildingOffset: [9.5, -8.5],
    billboardOffset: [-5.5, -1.8],
    accentColor: '#22C55E',
    techStack: ['Data Science', 'Data Analytics', 'AI/ML Engineering', 'Full-Stack MERN'],
    metrics: ['NIIT University', 'AP 04 → Rajasthan', 'Open for Roles'],
    summary:
      'Checkered flag at NIIT University, Neemrana! Connect with Vijay for Data Science, Data Analytics, AI/ML Engineering, or Full-Stack MERN roles, switch to the printable 2D CV, or smash the voxel volleyball beside the river.',
    highlights: [
      'B.Tech CSE (Data Science) at NIIT University, Neemrana, Rajasthan — originally from Pulivendula, Andhra Pradesh.',
      'Targeting high-ownership Data Science, Data Analytics, AI/ML Engineering, and Full-Stack MERN engineering roles.',
      'Drive onto the adjacent Voxel Volleyball Court beside the river overlook to rally balls over the net!',
    ],
    githubUrl: 'https://github.com/Vijayreddy080206',
    gpRadioLine: 'GP: Checkered flag at NIIT University Neemrana! Open the finale drawer or hit the volleyball court.',
  },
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

export const PIT_SWAP_COORDS: [number, number] = [-16.8, 4];
export const SPEED_TRAP_COORDS: [number, number] = [0, 22];
export const SPAWN_COORDS: [number, number, number] = [0, 0.95, 64];
export const VOLLEYBALL_CENTER: [number, number] = [21, -62];
export const BOWLING_CENTER: [number, number] = [26, 26];
export const DOMINO_CENTER: [number, number] = [26, 39];
