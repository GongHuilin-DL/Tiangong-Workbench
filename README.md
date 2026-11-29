# Tiangong Workbench

> **A local, private, all-in-one workbench** — Tiangong Workbench is a local-first, privacy-oriented all-in-one workbench for Windows. Inspired by Tiangong Kaiwu, China’s 17th-century encyclopedia of crafts and technology, its name reflects the idea of “gathering all tools under heaven into one workbench.” The project integrates weather, calendar, clock, command management, text snippets, path management, sticky notes, URL navigation, text and code utilities, online translation, Markdown notes, an AES-256-GCM encrypted vault, and system tools into 12 major modules, presented through a sidebar-based interface with a dark theme by default and support for light, dark, and follow-Windows modes. All personal data is stored locally under data/, and the entire project directory is portable. On Windows, double-clicking run.bat automatically creates the environment, installs dependencies, and starts the service; the app is then available at http://127.0.0.1:8760. For security, local access is login-free by default, while LAN access requires login and disables dangerous endpoints such as command execution and system tools by default. First-time use guides the creation of an administrator, and vault keys are kept only in memory. The project is suitable for users who want to reduce cloud dependency and manage everyday tools and personal data in one local workspace. It is released under the MIT License.

## Origin of the Name

Derived from *Tiangong Kaiwu* — China's 17th-century encyclopedia of crafts and technology. "Kaowu chengwu": accomplishing tasks through tools. **Tiangong Workbench = gathering all tools under heaven into one workbench**. The English "Tiangong" is homophonous with "Tiangong" ( Heavenly Palace), symbolizing space-station-level control in a local environment.

## Interface Layout

**Sidebar navigation style**: a dark grouped navigation sidebar on the left (Overview / Productivity Tools / Resource Navigation / Developer Tools / Knowledge & Security / System). The main area switches by page and remembers the last visited page. **Dark theme by default** (light / follow Windows light-dark mode can be switched via "Theme" in the top bar). A **full-screen login page** is shown when login is required. On small screens (mobile), it automatically switches to a top horizontal scrolling navigation.
<img src="assets/main_ui.png" alt="演示" width="1296" />

## Quick Start (Windows)

1. Install **Python 3.10+** (check `Add python.exe to PATH` during installation)
2. Place the project folder in any directory (recommended: `D:\LocalWorkbench`)
3. Double-click **run.bat**: on first run, it automatically creates a virtual environment, installs dependencies, and downloads the note rendering library
4. The browser automatically opens <http://127.0.0.1:8760>

Closing the command-line window stops the service.

## Feature List (12 Major Modules)

### Overview Homepage

| Module | Features |
|---|---|
| **Weather** | Built-in offline instant selection of 348 Chinese cities + online search for global cities; 1/3/7/15-day forecasts; weather condition SVG icons (sunny/cloudy/rain/snow/thunder/fog); visual temperature range bars (cold-warm gradient); high-wind/frost/freezing markers; automatically degrades to cached data when offline without crashing |
| **Calendar** | Gregorian + lunar calendar + statutory holidays + traditional festivals + 24 solar terms (offline engine, 1900–2100); today highlighted, weekends/holidays in red |
| **Analog Clock** | SVG clock face (60 ticks + hour/minute/second hands) + digital time + date and day of week |

### Productivity Tools

| Module | Features |
|---|---|
| **Command Management** | Three types of commands: cmd / PowerShell / Conda. Click to execute in a **new terminal** with the window kept open (prefers opening as a **tab** when Windows Terminal is installed); conda environments are automatically listed for selection; edit, single-select/multi-select/delete all |
| **Text Snippets** | One-click copy of commonly used text to clipboard; batch deletion |
| **Path Management** | Single-click an entry to open File Explorer and locate it (files are automatically highlighted); clear error when the path does not exist |
| **Sticky Notes** | Three-state kanban: To Do / In Progress / Completed (◀▶ manual transition); daily saving; historical review by date, keyword full-text search, delete by day |

### Resource Navigation

| Module | Features |
|---|---|
| **URL Navigation** | Built-in **86 entries in six categories A–F** (online AI chat / AI generation platforms / GitHub open-source repositories / local deployment frameworks / AI application frontends / practical tools) + **31 optional importable entries in five categories G–K** (remote control / download / crawler / security / development); category add/delete/rename (secondary confirmation on deletion); move URLs across categories, move up/down within the same category; browser auto-detection (Edge/Chrome/Firefox) + system default + manual path specification |

### Developer Tools

| Module | Features |
|---|---|
| **Text Tools** | Merge into one line (automatically recognizes cmd `^` / PS `` ` `` / Linux `\` line continuation characters); trim leading/trailing spaces; remove all spaces; delete specified strings (**case-sensitive/case-insensitive**); one-click conversion among three shell multi-line formats |
| **Code Tools** | Plain text / code Diff (two-column line-number comparison, can **ignore comments** — C/C++/C#/Java/Python/JS; add one line to the language registry to extend to a new language; can ignore whitespace); JSON / Python (black) / C-family code formatting |
| **Online Translation** | Three providers: MyMemory (free, no key required, default) / Baidu Translate / DeepL Free; API information configured and saved in the interface; 9 languages, one-click swap |

### Knowledge & Security

| Module | Features |
|---|---|
| **Notes** | Markdown rendering (marked.js localized, **available offline**); three views: edit / split-screen live preview / preview only; auto-save after pause + Ctrl+S |
| **Encrypted Vault** | AES-256-GCM authenticated encryption; **dual methods: master password / key file** (full re-encryption when switching); sensitive text + file encryption (≤100MB); automatic lock after 15 minutes of inactivity; keys kept only in memory and locked on restart |

### System

| Module | Features |
|---|---|
| **System Tools** | 14 tools: Device Manager, Disk Management, System Services, Task Manager, Environment Variables, Ping Test, WiFi toggle, Camera Settings, Bluetooth Settings, Volume +/-, Windows Theme, Power and Sleep; automatically prompts **UAC** for tools requiring administrator privileges |

## Theme & Personalization

Top bar "Theme": dark / light / **follow system (automatic switching with Windows light-dark mode)**; primary color picker; base font size 14–20px; takes effect immediately upon saving and is persisted.

## Security Model

- **Local access (127.0.0.1)**: login-free by default, experience-first (forced login can be configured)
- **LAN access** (mobile): change `server.host` in `config/default.yaml` to `0.0.0.0` → access `http://<computer IP>:8760` from a mobile browser → **forced login**, and execution-type endpoints (command execution / system tools / open path / open URL) are disabled by default (`allowDangerousOnLan` can be enabled)
- **First use**: the interface guides you to create an administrator (PBKDF2 with 600,000 iterations, passwords are never written to disk)
- Login sessions are stored in memory and automatically invalidated when the service restarts

## Data Backup & Migration (Important)

### Which Files Need Backup

All personal data is in the `data/` directory:

| File / Directory | Content | Backup Necessity |
|---|---|---|
| `data/commands.json` | Command management | ★★★ High |
| `data/snippets.json` | Text snippets | ★★★ High |
| `data/paths.json` | Path management | ★★★ High |
| `data/notes.json` | Sticky notes (including history) | ★★★ High |
| `data/bookmarks.json` | URL navigation (including custom categories) | ★★★ High |
| `data/mnotes.json` | Notes | ★★★ High |
| `data/translate.json` | Translation API configuration | ★★ Medium |
| `data/auth.json` | Administrator account | ★★ Medium (can be recreated after deletion) |
| `data/config.json` | Interface configuration such as theme | ★ Low (can be regenerated) |
| `data/vault_meta.json` | **Vault key metadata** | ★★★ **Critical** |
| `data/vault_texts.json` | Encrypted sensitive text | ★★★ **Critical** |
| `data/vault_files.json` + `data/vault_files/` | Encrypted files | ★★★ **Critical** |

> **Special reminder**: The three vault file groups (`vault_*`) **must be backed up together with your master password (or key file)**. Once `vault_meta.json` is lost, the encrypted data will **permanently be undecryptable**. If you use the key file method and the key file is stored outside the project (e.g., `D:\vault.key`), be sure to take it with you separately during migration.

### Migrating to a New Computer (Three Steps)

1. **Old computer**: stop the service (close the run.bat window), and copy the **entire project folder** (including `data/`) to a USB drive / cloud storage / LAN share
2. **New computer**: install Python 3.10+, and place the folder in any location
3. Double-click **run.bat**: it automatically rebuilds the virtual environment and installs dependencies, and all data is restored as-is

**Minimal backup plan**: back up only the `data/` directory (+ key files outside the project). Program files can be rebuilt at any time; data is the core asset. It is recommended to back up `data/` once a week.

## Configuration

| File | Purpose | How to Modify |
|---|---|---|
| `config/default.yaml` | Factory configuration: port, conda detection, weather timeout, security switches, auto-lock | Edit manually, takes effect after restart |
| `data/config.json` | Runtime user configuration (theme, etc.) | Modify via the "Theme" button in the interface |

## Directory Structure

```
LocalWorkbench/
├── run.bat                     # One-click startup (auto-creates environment/installs dependencies/downloads rendering library)
├── requirements.txt
├── config/
│   ├── default.yaml            # Factory configuration
│   ├── default_theme.json      # Default theme (dark)
│   ├── cities.json             # Built-in city library (348 cities)
│   ├── builtin_bookmarks.json  # URL library A–F (86 entries)
│   └── optional_bookmarks.json # URL library G–K (31 entries, optionally importable in the interface)
├── data/                       # User data (backup priority, see table above)
└── app/
    ├── main.py                 # FastAPI entry point
    ├── auth.py                 # Authentication and access control middleware
    ├── vault.py                # Encrypted vault engine
    ├── store.py                # Generic JSON storage factory
    ├── weather.py / calendar.py / commands.py / ...
    ├── routes/                 # API routes (16 groups)
    └── static/                 # Frontend (sidebar layout + 12 pages)
```

## License

MIT, see [LICENSE.txt](LICENSE.txt).