// Hover tooltip descriptions for every interactive and informational element.
// These are intentionally verbose and educational -- the user wants to learn
// what every piece of the dashboard means while they grow as a developer.

// ---- Header & toolbar ----

export const TIPS = {
  // Header
  appTitle: 'Dev Dashboard is your single operating view for every project in ~/projects/. It auto-scans the directory, reads git state, detects tech stacks, and optionally ingests telemetry logs so you can see which projects are alive, risky, or worth your next hour.',
  appSubtitle: 'The scanner reads every subdirectory under ~/projects/ looking for git repos, package.json, requirements.txt, Cargo.toml, and other signatures. Projects that are not git repos or have no recognizable files still appear but with less metadata.',
  timeframeSelect: 'Controls which time window the dashboard uses for analytics numbers. "7 days" shows only the last week of telemetry events. "30 days" is a good default for monthly patterns. "90 days" shows quarterly trends. "All time" includes everything ever ingested. This only affects projects that have telemetry configured -- scanner data (git, tech, files) is always current.',
  refreshBtn: 'Forces a full re-scan of ~/projects/. The scanner walks every project directory again, re-reads git state, re-detects tech stacks, re-counts files, and re-parses any telemetry logs. Use this after you have made changes in your projects (new commits, new files, updated logs). Keyboard shortcut: Ctrl+R.',
  helpBtn: 'Opens the help drawer with explanations of how the dashboard works, how ranking works, what telemetry means, and all keyboard shortcuts. Good place to start if this is your first time using the dashboard.',
  lastRefresh: 'Shows when the last scan completed. If this is stale, hit Refresh to get fresh data. The dashboard does not auto-refresh -- you control when it re-scans.',

  // Stats bar chips
  statProjects: 'Total number of project directories found under ~/projects/. This includes everything the scanner discovered: active repos, scaffolds, stale projects, and even empty directories that have a recognizable project structure.',
  statActive: '"Active" means the project has a recent git commit (within the last 30 days) and no critical warnings. These are the projects you are presumably working on right now.',
  statGitRepos: 'How many of your projects are git repositories. Projects without git still appear in the dashboard but have limited metadata -- no branch info, no commit history, no dirty file tracking. If a project shows "No git repository," consider running git init in it.',
  statTotalCommits: 'The sum of all git commits across every project. This is a rough measure of total development effort captured in version control. A project with 500 commits has more history (and presumably more complexity) than one with 5.',
  statDirty: '"Dirty" means a project has uncommitted changes -- files that have been modified, added, or deleted but not yet committed to git. This is important because dirty files mean work-in-progress that could be lost if something goes wrong. Consider committing frequently.',
  statWarnings: 'The number of projects that triggered scanner warnings. Warnings include things like: no .gitignore file, no README, very large uncommitted changes, missing lock files, or other code health signals. Click into a project to see its specific warnings.',
  statEventsTracked: 'Total telemetry events ingested across all projects. Events come from JSONL log files or imported provider usage data (OpenAI, Anthropic, Google). If this is 0, none of your projects have telemetry configured yet -- you can set it up in any project\'s detail view.',

  // Search
  searchInput: 'Search across project names, slugs, descriptions, tech stacks, categories, git branches, feature names, and event names. The search is case-insensitive and matches partial strings. Keyboard shortcut: press / to focus this field. Press Escape to clear and unfocus.',

  // Filter buttons
  filterAll: 'Show every project the scanner found, regardless of status, category, or telemetry state. This is the default view and the best starting point.',
  filterAttention: 'Show only projects that need your attention right now. A project "needs attention" if it has scanner warnings (code health issues), telemetry errors (failures in production), or significant spend. This filter helps you triage -- start here when you sit down to work.',
  filterUsage: 'Show only projects that have recorded usage events in the current timeframe. "Usage" means real behavior captured in telemetry logs: API calls, page views, feature activations, etc. Projects with zero events are hidden. If nothing shows up, you may need to configure telemetry sources.',
  filterReliability: 'Show only projects that have recorded failures (errors) in the current timeframe. This is your "what is broken" filter. If a project appears here, something went wrong -- an API returned an error, a request failed, or a user hit a bug. Investigate these first.',
  filterSpend: 'Show only projects that have recorded cost data in the current timeframe. "Spend" typically comes from AI model provider usage (OpenAI, Anthropic, Google) but can include any cost field in your telemetry logs. Use this to find which projects are costing you money.',
  filterLaunchable: 'Show only projects that have at least one launch action available: a dev command, a local URL, a live deployment URL, or a git origin. These are projects you can "do something with" right now -- launch a dev server, open the live site, etc.',
  filterNotInstrumented: 'Show only projects that do NOT have telemetry configured. These projects are "flying blind" -- you can see their git state and code health, but you have no visibility into how they are actually being used, whether they are failing, or what they are costing. Consider adding a JSONL log source.',
  filterCategory: (cat: string) => `Show only projects in the "${cat}" category. Categories are auto-detected from the project structure or set manually via overrides. Filtering by category helps when you want to focus on one type of work (e.g., only web apps, only APIs, only libraries).`,
  filterStatus: (status: string) => `Show only projects with status "${status}". Status is determined by the scanner based on git recency and project health:\n\n- active: Recent commits, no critical issues\n- scaffold: Project structure exists but minimal commits\n- stale: No commits in 30+ days\n- archived: Explicitly marked or very old\n- missing: Project directory was expected but not found`,

  // ---- Card elements ----

  statusDot: (status: string) => {
    switch (status) {
      case 'active': return 'GREEN DOT = Active. This project has recent git activity (commits within the last 30 days) and no critical health warnings. It is presumably something you are working on.'
      case 'scaffold': return 'AMBER DOT = Scaffold. This project has been initialized but has very few commits. It is in early setup or was just created. Consider fleshing it out or archiving it if abandoned.'
      case 'stale': return 'GRAY DOT = Stale. This project has not had a commit in over 30 days. It may still work fine, but it is not being actively developed. If you plan to return to it, check for dependency updates.'
      case 'archived': return 'DIM DOT = Archived. This project is very old or was explicitly marked as archived. It is kept for reference but is not expected to receive new work.'
      case 'missing': return 'RED DOT = Missing. The scanner expected to find this project (perhaps from an override config) but the directory does not exist or is empty. Check if it was moved or deleted.'
      default: return `Status: ${status}. The colored dot indicates the project\'s current lifecycle state based on git activity and scanner signals.`
    }
  },

  sourceBadge: (source: string) => {
    if (source.includes('override')) return 'OVERRIDE means you (or a config file) manually provided metadata for this project -- things like description, category, dev command, or deployment URL. Overrides supplement what the auto-scanner finds.'
    return 'AUTO means all metadata for this project was discovered automatically by the scanner. No manual overrides have been applied. The scanner reads git, package files, and directory structure to infer everything.'
  },

  categoryBadge: (cat: string) => `Category: "${cat}". Categories help you group projects by their purpose. Common categories include web-app, desktop-app, mobile-app, API, library, platform, and work-tool. Categories are auto-detected from the tech stack or set via overrides.`,

  techTag: (tech: string) => {
    const explanations: Record<string, string> = {
      'TypeScript': 'TypeScript is a typed superset of JavaScript. It adds static type checking, which catches bugs before your code runs. Found via tsconfig.json or typescript in package.json dependencies.',
      'JavaScript': 'JavaScript is the language of the web browser and Node.js. Found via .js files or package.json without TypeScript.',
      'React': 'React is a UI library by Meta for building interactive user interfaces using components. Found in package.json dependencies. React apps typically use JSX/TSX files.',
      'Vue': 'Vue is a progressive JavaScript framework for building UIs. Found in package.json dependencies. Similar to React but with a template-based syntax.',
      'Svelte': 'Svelte is a compiler-based UI framework. Unlike React/Vue, it compiles your code at build time instead of running a virtual DOM at runtime. Found in package.json dependencies.',
      'Next.js': 'Next.js is a React framework that adds server-side rendering, routing, and API routes. Found in package.json dependencies. It is one of the most popular ways to build production React apps.',
      'Node.js': 'Node.js is a JavaScript runtime that lets you run JavaScript outside the browser. Found via package.json or server-side .js files. Most JavaScript tooling runs on Node.',
      'Python': 'Python is a general-purpose programming language popular for scripting, data science, web backends, and AI/ML. Found via requirements.txt, pyproject.toml, or .py files.',
      'Flask': 'Flask is a lightweight Python web framework for building APIs and web apps. Found in requirements.txt or pyproject.toml. Good for small-to-medium backends.',
      'FastAPI': 'FastAPI is a modern, high-performance Python web framework for building APIs. Found in requirements.txt. It uses type hints and generates API documentation automatically.',
      'Django': 'Django is a full-featured Python web framework with an ORM, admin panel, and auth system built in. Found in requirements.txt. Good for large, data-driven web apps.',
      'Rust': 'Rust is a systems programming language focused on safety and performance. Found via Cargo.toml. It prevents memory bugs at compile time and is used for performance-critical software.',
      'Go': 'Go (Golang) is a language by Google designed for simplicity and concurrency. Found via go.mod. Common for backend services, CLI tools, and infrastructure.',
      'Docker': 'Docker containerizes your application so it runs the same way everywhere. Found via Dockerfile or docker-compose.yml. Containers package your code with its dependencies.',
      'Electron': 'Electron lets you build desktop apps using web technologies (HTML, CSS, JavaScript). Found in package.json dependencies. This dashboard itself is an Electron app.',
      'Tailwind': 'Tailwind CSS is a utility-first CSS framework. Instead of writing custom CSS classes, you compose styles from small utility classes like "flex", "p-4", "text-red-500".',
      'Vite': 'Vite is a fast build tool for modern web projects. It serves code via native ES modules during development for instant hot reload, then bundles for production.',
      'SQLite': 'SQLite is an embedded database stored as a single file. Found by detecting .sqlite or .db files. Unlike Postgres or MySQL, it needs no separate server process.',
      'PostgreSQL': 'PostgreSQL (Postgres) is a powerful open-source relational database. Found in dependencies or config files. Used for production data storage in most serious web apps.',
      'Tauri': 'Tauri is a framework for building lightweight desktop apps using web frontends with a Rust backend. Smaller and faster than Electron but less mature.',
      'Express': 'Express is the most popular Node.js web framework for building APIs and web servers. Found in package.json dependencies. Simple, flexible, and widely documented.',
    }
    return explanations[tech] || `"${tech}" is a technology, framework, or tool detected in this project. The scanner identifies technologies by reading package.json dependencies, requirements.txt, Cargo.toml, go.mod, and other configuration files in the project root.`
  },

  warningTag: (warning: string) => `WARNING: "${warning}"\n\nScanner warnings flag potential code health issues. Common warnings include:\n- No .gitignore: Risk of committing sensitive files (API keys, node_modules)\n- No README: Makes it hard for others (or future you) to understand the project\n- Large uncommitted changes: Risk of losing work\n- Missing lock file: Dependency versions may not be reproducible\n\nWarnings do not mean something is broken -- they mean something could be improved.`,

  deployLink: (platform: string, url: string) => `This project is deployed to "${platform}" at ${url}. A deployment URL means the project is live and accessible on the internet. You can click the "Live" action button to open it in your browser.`,

  // Git info
  gitBranch: (branch: string) => `Current git branch: "${branch}"\n\nA branch is a parallel version of your code. The "main" or "master" branch is typically the primary version. Feature branches (like "feature/login" or "fix/bug-123") let you work on changes without affecting the main code. When you are done, you merge the branch back.`,
  gitCommitHash: (hash: string) => `Commit hash: ${hash}\n\nThis is the unique identifier (SHA) of the most recent commit. Every git commit gets a unique hash. You can use this hash to reference this exact point in the project\'s history. The short hash shown here is the first 7 characters of the full 40-character SHA.`,
  gitCommitAgo: (ago: string) => `Last commit was: ${ago}\n\nThis tells you how recently someone (probably you) saved changes to this project. Recent commits (minutes/hours ago) suggest active work. Older commits (weeks/months ago) suggest the project is paused or finished.`,
  gitDirty: (count: number) => `${count} dirty file${count === 1 ? '' : 's'}\n\nDirty files are changes in your working directory that have NOT been committed to git yet. This includes modified files, new files, and deleted files. Until you commit these changes, they exist only on your local machine and could be lost.\n\nConsider committing frequently with descriptive messages so you can always roll back if something breaks.`,
  gitCommitCount: (count: number) => `${count.toLocaleString()} total commits\n\nThis is the total number of commits in this repository\'s history. More commits generally means more development history. A project with 3 commits was just started; one with 300 has significant history. Each commit is a snapshot of the entire project at a point in time.`,
  noGit: 'This project directory does not contain a git repository. Without git, you have no version history, no branches, no ability to roll back changes, and no way to collaborate. Consider running "git init" in this directory to start tracking changes.',

  // Analytics chips
  analyticsEvents: (count: string, timeframe: string) => `${count} telemetry events recorded in the ${timeframe} window.\n\nAn "event" is a single logged action: an API call, a page view, a feature use, a model invocation, etc. More events = more activity. The count helps you understand which projects are actually being used vs. just sitting in your projects folder.`,
  analyticsSpend: (amount: string, timeframe: string) => `${amount} of tracked spend in the ${timeframe} window.\n\nSpend comes from cost data in your telemetry logs or imported provider usage files. For AI projects, this typically represents API costs (tokens used x price per token). Tracking spend helps you catch runaway costs early and understand the economics of each project.`,
  analyticsFailures: (count: string, timeframe: string) => `${count} failure events in the ${timeframe} window.\n\nFailures are events where something went wrong: an API returned an error, a request timed out, an exception was thrown, etc. If this number is high relative to total events, the project has a reliability problem. Click into the project detail to see which features are failing.`,
  analyticsTopFeature: (feature: string) => `Top feature: "${feature}"\n\nThis is the feature (or module) with the most telemetry events in this project. Features are identified by the "feature" field in your JSONL telemetry logs. Knowing which feature gets the most usage helps you prioritize where to invest development time.`,

  // Action buttons
  actionCode: 'Opens this project in Visual Studio Code (VS Code), a popular code editor. VS Code was auto-detected on your system. This is the fastest way to start reading or editing the project\'s code.',
  actionTerminal: 'Opens a terminal window (command prompt) already positioned in this project\'s directory. From here you can run commands like "npm install", "git status", "python app.py", etc. The terminal is where you interact with your project via the command line.',
  actionExplorer: 'Opens this project\'s folder in Windows File Explorer. Useful for browsing files visually, copying files in/out, or checking folder sizes. This is the same as navigating to the folder manually in Explorer.',
  actionDev: 'Runs this project\'s configured dev command (like "npm run dev" or "python app.py"). This typically starts a local development server so you can see the project running in your browser at localhost. The dev command is detected from package.json scripts or set manually via overrides.',
  actionLive: 'Opens this project\'s live deployment URL in your default web browser. This takes you to the production version of the project that is accessible on the internet. Use this to verify that what is deployed matches what you expect.',
  actionLocal: 'Opens this project\'s local development URL (typically http://localhost:PORT) in your browser. This only works if the project\'s dev server is currently running. Start the dev server first using the "Dev" button or by running the dev command in a terminal.',

  cardNotes: 'These are custom notes attached to this project via the overrides configuration. Notes can contain anything: reminders, context about the project\'s purpose, deployment instructions, or TODO items.',

  // Card itself
  cardClick: 'Click to open the detailed view for this project. The detail view shows full analytics, feature breakdown, code health, file composition, and telemetry configuration. Press Escape or click "Back to projects" to return to the grid.',

  // ---- Detail view ----

  backBtn: 'Returns to the card grid view showing all projects. Keyboard shortcut: Escape.',
  detailTelemetryChip: (label: string) => {
    switch (label) {
      case 'Telemetry active': return 'TELEMETRY ACTIVE means this project has at least one configured event source AND the dashboard has successfully parsed events from it. You are getting real usage, cost, and reliability data for this project.'
      case 'Configured, waiting for data': return 'CONFIGURED means a telemetry source was set up for this project, but no events have been parsed yet. Check that the log file path is correct and that events are being written to it.'
      default: return 'NOT INSTRUMENTED means no telemetry source has been configured for this project. You can see git and code health data, but there is no visibility into usage, errors, or costs. Scroll down to "Telemetry Setup" to add a source.'
    }
  },

  // Detail stats
  detailUsage: (timeframe: string) => `Total telemetry events recorded in the ${timeframe} window. Each event represents one logged action (API call, page view, feature use). Higher numbers mean more activity. Compare across timeframes to spot trends.`,
  detailSpend: (timeframe: string) => `Total cost tracked in the ${timeframe} window. Costs come from provider usage imports (OpenAI, Anthropic, Google) or from a "cost_usd" field in your JSONL telemetry logs. This helps you understand the economics of running this project.`,
  detailFailures: (timeframe: string) => `Number of error events in the ${timeframe} window. Every time a telemetry event has an error field set (or success=false), it counts as a failure. High failure counts mean something is unreliable. Dig into the Features section to find which specific features are failing.`,
  detailReliability: 'Reliability rate = (error events / total events) x 100. A rate of 0% means no errors. 5% means 1 in 20 requests fails. Above 10% is a serious problem. This only reflects errors captured in telemetry -- it does not catch errors that happen before logging.',
  detailPeak: 'The hour of the day when this project sees the most telemetry activity. "9:00 AM (morning)" means most usage happens in the morning. This helps you understand WHEN your project matters -- schedule maintenance and deploys outside peak hours.',
  detailDirty: 'Number of files with uncommitted changes in the git working directory. These are changes that exist only on your local machine. If your computer dies, these changes are lost. Commit early and often.',
  detailLastCommit: 'How long ago the most recent git commit was made. Recent commits (today, yesterday) mean active development. Old commits (weeks, months) mean the project is paused.',
  detailCommitCount: 'Total number of commits in this repository\'s entire git history. Each commit is a saved snapshot of the project. More commits = longer history = more ability to trace changes and roll back.',

  // Detail git
  detailOrigin: (url: string) => `Remote origin: ${url}\n\nThe "origin" is the remote repository URL where this project is hosted (GitHub, GitLab, etc.). When you "git push", your commits go here. When you "git pull", you get other people\'s commits from here. If there is no origin, the project only exists on your local machine.`,

  // Detail sections
  sectionWarnings: 'Scanner warnings highlight code health issues that deserve attention. These are not errors -- your project still works. They are signals that something could be improved for long-term maintainability, security, or collaboration.',
  sectionUsageWindows: 'Usage windows show the same project\'s telemetry data sliced into different time periods. Comparing 7d vs 30d vs 90d helps you spot trends: is usage growing, stable, or declining? Is spend increasing? Are errors getting worse?',
  sectionFeatures: 'Features are distinct functional areas of your project, identified by the "feature" field in telemetry events. For example, an API might have features like "auth", "search", "upload". Feature-level analytics show which parts of your project get the most use, cost the most, or fail the most.',
  sectionFileMix: 'The file mix shows which file extensions are most common in this project. A project dominated by .ts files is a TypeScript project. Lots of .py files means Python. The bar chart shows relative proportions. This helps you understand the project\'s composition at a glance.',
  sectionTelemetrySetup: 'Telemetry setup lets you connect this project to local log files or import usage data from AI providers. Once configured, the dashboard can show usage counts, costs, error rates, and feature breakdowns. You need at least one event source to get analytics data.',

  // Window chips
  windowChip: (key: string) => {
    switch (key) {
      case '7d': return '7-day window: shows only events from the last 7 days. Best for seeing what is happening RIGHT NOW. Use this to catch sudden spikes or drops in usage/errors.'
      case '30d': return '30-day window: shows events from the last month. Good default for understanding current project health and trends. Smooths out daily noise.'
      case '90d': return '90-day window: shows events from the last quarter. Best for spotting longer-term trends: is this project growing, stable, or dying?'
      case 'all': return 'All-time window: shows every event ever ingested. Gives you the complete picture but can be dominated by historical data that may not reflect current behavior.'
      default: return `${key} time window: shows telemetry events within this period. Compare across windows to spot trends.`
    }
  },

  // Feature chips
  featureName: (name: string) => `Feature: "${name}"\n\nA feature is a named functional area of your project. Features come from the "feature" field in your JSONL telemetry logs. Good feature names are things like "auth", "search", "checkout", "upload" -- they map to user-facing capabilities.`,
  featureSpend: 'How much this specific feature has cost in the selected timeframe. Useful for identifying which parts of your project are expensive to run. If one feature dominates spend, it might be worth optimizing.',
  featureErrors: 'How many error events this feature produced in the selected timeframe. Features with high error counts relative to total events are reliability hotspots. Fix these first to improve user trust.',
  featurePeak: 'The hour of the day when this feature is used most. Helps you understand when specific functionality matters. An "auth" feature peaking at 9 AM makes sense -- people log in at the start of the day.',
  featureLastSeen: 'When this feature last produced a telemetry event. If the last event was weeks ago, the feature might be unused, broken, or the logging stopped working.',
  featureTopEvent: (name: string, count: number) => `Event "${name}" was recorded ${count.toLocaleString()} times. Events are specific actions within a feature. For example, the "auth" feature might have events like "login_attempt", "login_success", "password_reset". Tracking events helps you understand exactly what users do.`,

  // Extension bars
  extensionBar: (ext: string, count: number) => `${ext || '(no extension)'}: ${count.toLocaleString()} files\n\nFile extensions tell you what kind of code or content a project contains. Common extensions:\n- .ts/.tsx = TypeScript/React\n- .js/.jsx = JavaScript/React\n- .py = Python\n- .css = Stylesheets\n- .json = Configuration/data\n- .md = Documentation (Markdown)\n- .html = Web pages`,

  // Telemetry setup
  addGenericJsonl: 'Add a Generic JSONL event source. JSONL (JSON Lines) is a format where each line of a file is a separate JSON object. Your project logs events one per line. The dashboard reads these lines and aggregates them into usage, cost, and error metrics.\n\nExample line:\n{"timestamp":"2024-01-15T10:30:00Z","feature":"search","event":"query","cost_usd":0.002,"success":true}',
  addApiUsage: 'Add an API Usage log source. This adapter is optimized for request/response logs from API services. It expects fields like model, tokens, cost, and duration. Good for projects that call AI model APIs.',
  sourceLabel: 'A friendly name for this event source. This is just for your reference -- call it whatever helps you identify which log file it points to.',
  sourcePath: 'The absolute file path to the JSONL log file on your computer. The dashboard reads this file every time you hit Refresh. Make sure the path is correct and the file exists.\n\nExample: C:\\Users\\you\\projects\\my-app\\logs\\events.jsonl',
  sourceDescription: 'Optional description of what this event source captures. Helps you remember the purpose months later.',
  sourceEnabled: 'When enabled, this source is read during every portfolio refresh. Disable a source to temporarily exclude its events without deleting the configuration. Useful when a log file is producing bad data.',
  sourceRemove: 'Permanently removes this event source configuration. The actual log file on disk is NOT deleted -- only the dashboard\'s reference to it. You can always re-add it later.',
  fieldMapTimestamp: 'The JSON key in your log file that contains the event timestamp. Timestamps should be in ISO 8601 format (e.g., "2024-01-15T10:30:00Z"). Without a valid timestamp, the dashboard cannot place events in time windows.',
  fieldMapFeature: 'The JSON key that identifies which feature this event belongs to. Features group events into functional areas (e.g., "auth", "search", "billing"). If your logs do not have a feature field, use a constant value.',
  fieldMapEventName: 'The JSON key for the event name (what action happened). Examples: "query", "login", "upload", "generate". Event names appear in the feature detail view and help you understand specific user actions.',
  fieldMapCostUsd: 'The JSON key for the cost of this event in USD. Used for spend tracking. If your events do not have cost data, leave the default -- events with missing cost fields are counted as $0.',
  fieldMapSuccess: 'The JSON key that indicates whether this event succeeded. Should be a boolean (true/false). Events with success=false are counted as failures in reliability metrics.',
  fieldMapError: 'The JSON key that contains error details. If this field is present and non-empty, the event is counted as a failure. Can be a string (error message) or a boolean.',
  fieldMapDurationMs: 'The JSON key for the event duration in milliseconds. Used for performance analysis. Example: an API call that took 2500ms means the field value is 2500.',
  fieldMapUserId: 'The JSON key for the user identifier. Used for counting unique users per feature. Can be any string identifier -- email, UUID, session ID, etc.',
  fieldMapQuantity: 'The JSON key for the quantity associated with this event. For API calls, this might be token count. For e-commerce, it might be item count. Used for volume tracking beyond simple event counts.',

  providerImportSelect: 'Choose which AI model provider this usage file came from. The dashboard understands the CSV/JSON export format from each provider:\n\n- OpenAI: Usage exports from platform.openai.com\n- Anthropic: Usage exports from console.anthropic.com\n- Google: Usage exports from AI Studio or Cloud Console\n- Other: Generic CSV with columns the dashboard will try to auto-detect',
  providerImportBtn: 'Select a CSV, JSON, or JSONL file exported from your AI model provider. The dashboard parses it and converts the rows into telemetry events. Each row becomes an event with timestamp, model, tokens, and cost data.\n\nYou can find usage exports in your provider\'s web dashboard under "Usage" or "Billing".',
  providerImportRecord: (label: string, fileName: string, rows: number) => `Imported "${fileName}" as "${label}" (${rows.toLocaleString()} rows). These rows have been converted to telemetry events and included in this project\'s analytics. Importing the same file again will create duplicate events.`,
  telemetryNotes: 'Free-form notes about this project\'s telemetry setup. Use this to document what log files exist, how events are generated, what fields mean, or any quirks. This is saved per-project and persists across sessions.',
  saveTelemetryBtn: 'Saves the current telemetry configuration (event sources, field mappings, notes) and triggers a full portfolio refresh. The refresh re-reads all configured log files and rebuilds analytics. If you changed a file path or field mapping, you need to save and refresh to see the effect.',

  // Command palette
  commandPalette: 'The command palette lets you quickly jump to any project by typing part of its name. It searches across project names, categories, and tech stacks. Navigate with arrow keys, press Enter to open, press Escape to close.\n\nKeyboard shortcut: Ctrl+K',
} as const

// Helper for field map tooltip lookup
export function fieldMapTip(key: string): string {
  const map: Record<string, string> = {
    timestamp: TIPS.fieldMapTimestamp,
    feature: TIPS.fieldMapFeature,
    eventName: TIPS.fieldMapEventName,
    costUsd: TIPS.fieldMapCostUsd,
    success: TIPS.fieldMapSuccess,
    error: TIPS.fieldMapError,
    durationMs: TIPS.fieldMapDurationMs,
    userId: TIPS.fieldMapUserId,
    quantity: TIPS.fieldMapQuantity,
  }
  return map[key] || `Field mapping for "${key}". This tells the dashboard which JSON key in your log file corresponds to this data type.`
}
