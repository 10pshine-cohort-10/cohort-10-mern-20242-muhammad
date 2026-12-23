# 📑 Inkwell Notes Application — Ultimate Presentation & Project Master Guide
> 🎯 **10Pearls Shine Cohort 10 — Comprehensive Architecture, Command Manual & Viva Prep**  
> 📌 **Repository Root:** `./` (project root folder)  
> 🌐 **Live URLs:** Frontend: [http://localhost:5173](http://localhost:5173) | Backend API: [http://localhost:5000](http://localhost:5000)

---

## 🧭 Fihrist (Table of Contents)
1. [🎤 2-Minute Presentation Pitch (Opening Script)](#1--2-minute-presentation-pitch-opening-script)
2. [💻 Har Ek Command Ki Mukammal Tafseel (All Commands Explained)](#2--har-ek-command-ki-mukammal-tafseel-all-commands-explained)
   - [A. Root Monorepo Commands](#a-root-monorepo-commands-run-from-project-root)
   - [B. Backend Server Commands](#b-backend-server-commands-run-inside-server)
   - [C. Frontend Client Commands](#c-frontend-client-commands-run-inside-client)
   - [D. Database & Migration Commands](#d-database--migration-commands)
   - [E. SonarQube Quality Scanner Commands](#e-sonarqube-quality-scanner-commands)
3. [🧪 Testing Breakdown: Frontend vs Backend (Kis Tool Se Kya Test Ho Raha Hai?)](#3--testing-breakdown-frontend-vs-backend)
   - [Backend Testing Stack (Mocha + Chai + Sinon + Supertest + NYC)](#backend-testing-stack-mocha--chai--sinon--supertest--nyc)
   - [Frontend Testing Stack (Jest + React Testing Library + Babel)](#frontend-testing-stack-jest--react-testing-library--babel)
4. [🟢 Node.js Kahan aur Kaise Use Ho Raha Hai?](#4--nodejs-kahan-aur-kaise-use-ho-raha-hai)
5. [⚛️ React Kahan aur Kaise Use Ho Raha Hai?](#5-️-react-kahan-aur-kaise-use-ho-raha-hai)
6. [🛣️ Routers Ka Jaiza: React Router DOM vs Express Router](#6-️-routers-ka-jaiza-react-router-dom-vs-express-router)
7. [🗄️ MySQL Deep Dive: Files, Schema, aur Connection Pool](#7-️-mysql-deep-dive-files-schema-aur-connection-pool)
8. [🏗️ Project Management & 4-Layer Architecture](#8-️-project-management--4-layer-architecture)
9. [🛡️ Enterprise Security Implementations](#9-️-enterprise-security-implementations)
10. [🌿 Git 9-Branch Strategy (4-Week Submission Plan)](#10--git-9-branch-strategy-4-week-submission-plan)
11. [🎯 Top 10 Viva & Presentation Questions (Panelist Q&A)](#11--top-10-viva--presentation-questions-panelist-qa)

---

## 1. 🎤 2-Minute Presentation Pitch (Opening Script)

Jab aap presentation shuru karein, toh yeh opening pitch aapko strong aur professional impression degi:

> *"Respected mentors and evaluators, assalam-o-alaikum!  
> Mera naam [Aapka Naam] hai aur aaj main introduce kar raha hoon **Inkwell** — ek enterprise-grade, secure, full-stack Notes Management Application.  
> 
> Is project ki 4 core strengths hain:  
> 1. **Clean 4-Layer Architecture:** Backend par humne Controllers, Services, Models aur Routers ko alag rakha hai, jo industry-standard maintainability deta hai.  
> 2. **Production-Grade Security:** Humne authentication ke liye JWT ko localStorage mein save nahi kiya, balke **HttpOnly SameSite=Strict secure cookies** use ki hain taake XSS aur CSRF attacks namumkin ho jayein. Saath hi XSS sanitization (DOMPurify + sanitize-html), rate limiting aur SQL prepared statements lagaye hain.  
> 3. **Relational Data Integrity with MySQL:** Humne MongoDB ki jagah MySQL 8 use kiya hai, connection pooling (10 connections) aur Foreign Key cascade delete ke saath.  
> 4. **Testing & Quality Tooling:** Backend ke liye **Mocha + Chai + Sinon + Supertest + NYC** aur frontend ke liye **Jest + React Testing Library** configured hain, aur code quality checks ke liye SonarQube scanner setup hai."*

---

## 2. 💻 Har Ek Command Ki Mukammal Tafseel (All Commands Explained)

Yahan project ki har ek command, uska working folder, aur uske peeche chalne wale tools ki tafseel di gayi hai:

---

### A. Root Monorepo Commands (Run from Project Root)
📁 **Working Directory:** Repository root (`./`)

| Command | Peeche Kya Tool Chalta Hai? | Yeh Command Kya Karti Hai? (Tafseel) |
|:---|:---|:---|
| `npm run install:all` | `npm CLI` (`--prefix`) | Server aur Client dono folders ke andar jaa kar unke tamam dependencies package download aur install karta hai. Ek hi command se poora project setup ho jata hai. |
| `npm run dev:server` | `nodemon` via npm | Backend Express server ko development mode mein start karta hai port `5000` par. Jab bhi backend ki koi file change hogi, server khud-ba-khud restart ho jayega. |
| `npm run dev:client` | `vite` via npm | Frontend React app ko development mode mein run karta hai port `5173` par. Hot Module Replacement (HMR) ki madad se page reload kiye baghair live changes show hoti hain. |
| `npm run start:server` | `node server.js` | Backend server ko single-process mode mein start karta hai (production deployment ke liye pehle `NODE_ENV=production` set karna zaroori hai taake `Secure` cookies enable hon). |
| `npm run build:client` | `vite build` | React frontend ka production-ready optimized aur minified HTML, CSS, aur JS bundle banata hai jo `client/dist` folder mein save hota hai. |
| `npm run test:all` | `Mocha` + `Jest` | Root se `test:server` aur `test:client` dono test scripts sequentially run karta hai. |
| `npm run test:server` | `Mocha` | Sirf backend ke unit tests (`tests/unit/**/*.test.js`) run karta hai. Integration tests ke liye `server/` mein `npm run test:integration` alag run hota hai. |
| `npm run test:client` | `Jest` | Sirf frontend React components aur hooks ke unit tests (`jest --passWithNoTests`) run karta hai. |

---

### B. Backend Server Commands (Run inside `server/`)
📁 **Working Directory:** `server/`

```powershell
cd server
```

| Command | Tool / Engine | Tafseel aur Maqsad |
|:---|:---|:---|
| `npm run dev` | `nodemon` | `server.js` ko watch mode mein start karta hai. Console par Pino logger ke colored structured logs nazar aate hain. |
| `npm start` | `node` | Production entry point `node server.js` ko execute karta hai. |
| `npm test` | `cross-env` + `mocha` | Backend ke tamam unit tests run karta hai. `cross-env NODE_ENV=test` set karta hai taake test database connect ho. |
| `npm run test:unit` | `mocha` | `tests/unit/**/*.test.js` ke andar controllers, services, aur middlewares ke isolated unit tests run karta hai. |
| `npm run test:integration` | `mocha` + `supertest` | `tests/integration/**/*.test.js` ko run karta hai jisme actual HTTP requests bhej kar API endpoints verify kiye jaate hain. |
| `npm run db:migrate` | `node scripts/migrateNotesSchema.js` | `notes` table ke required columns aur `notes_revision_guard` trigger install/upgrade karta hai (`DB_MIGRATION_USER`/`DB_MIGRATION_PASSWORD` ya `DB_USER`/`DB_PASSWORD` use karta hai). API start karne se pehle `server/` directory mein run karein. |
| `npm run db:test` | `node scripts/testDb.js` | Direct MySQL server ko ping bhejta hai aur check karta hai ke `notes_app` database connect ho raha hai ya nahi. |
| `npm run coverage` | `nyc` (Istanbul) + `mocha` | Har backend file ki line-by-line test coverage measure karta hai aur `coverage/lcov.info` file generate karta hai jo SonarQube use karta hai. |

---

### C. Frontend Client Commands (Run inside `client/`)
📁 **Working Directory:** `client/`

```powershell
cd client
```

| Command | Tool / Engine | Tafseel aur Maqsad |
|:---|:---|:---|
| `npm run dev` | `Vite` | Local development server chalata hai [http://localhost:5173](http://localhost:5173) par. Bohat fast startup deta hai. |
| `npm run build` | `Vite` + `Rollup` | React components, Tailwind styles, aur assets ko compile karke deployment ke liye bundle banata hai. |
| `npm run preview` | `Vite preview` | Production build (`dist` folder) ko locally test karne ke liye temporary server chalata hai. |
| `npm test` | `Jest` + `Babel` | Frontend ke Jest unit tests (`jest --passWithNoTests`) ko run karta hai. |
| `npm run test:coverage` | `Jest --coverage` | Frontend components ki line, branch, aur function coverage calculate karta hai aur `coverage/lcov.info` banata hai. |

---

### D. Database & Migration Commands
📁 **Working Directory:** Repository root (`./`)

```powershell
# PowerShell mein MySQL server mein schema.sql import karna (Tables aur Indexes banana):
Get-Content database/schema.sql | mysql -u root -p

# Ya agar password nahi hai (default XAMPP/WAMP):
Get-Content database/schema.sql | mysql -u root

# Ya cmd.exe redirection ke zariye:
cmd /c "mysql -u root -p < database\schema.sql"
```

---

### E. SonarQube Quality Scanner Commands
📁 **Working Directory:** Repository root (`./`)
*(Note: Is repository mein Docker Compose file shamil nahi hai; SonarQube scan chalane ke liye aapke paas local ya remote SonarQube server pehle se running hona chahiye.)*

```powershell
# 1. Coverage reports generate karna (Zaroori step scan se pehle)
cd server ; npm run coverage ; cd ../client ; npm run test:coverage ; cd ..

# 2. SonarQube Scanner Run Karna (SONAR_TOKEN environment variable ke zariye — command-line args mein token expose na karein)
# Pehle session mein set karein: $env:SONAR_TOKEN = "<YOUR_SONAR_TOKEN>"
sonar-scanner `
  "-Dsonar.projectKey=notes-app" `
  "-Dsonar.sources=server/src,client/src" `
  "-Dsonar.javascript.lcov.reportPaths=server/coverage/lcov.info,client/coverage/lcov.info" `
  "-Dsonar.host.url=http://localhost:9000"
```

---

## 3. 🧪 Testing Breakdown: Frontend vs Backend

Evaluators testing par sab se zyada focus karte hain. Yahan clear breakdown hai ke frontend aur backend kis kis library se configure kiye gaye hain:

```
                               ┌────────────────────────────────────────┐
                               │     Monorepo Testing Architecture      │
                               └───────────────────┬────────────────────┘
                                                   │
                        ┌──────────────────────────┴──────────────────────────┐
                        ▼                                                     ▼
      [Backend Stack (Mocha Stack)]                         [Frontend Stack (Jest Stack)]
       • Test Runner: Mocha                                  • Test Runner: Jest
       • Assertions: Chai (`expect`, `should`)               • DOM Environment: jsdom
       • Mocking & Spying: Sinon                             • Component Testing: React Testing Library
       • API Endpoints: Supertest                            • User Interactions: @testing-library/user-event
       • Code Coverage: NYC (Istanbul)                       • Transpilation: Babel (babel-jest)
```

---

### Backend Testing Stack (Mocha + Chai + Sinon + Supertest + NYC)

1. **Mocha (`^10.4.0`):**
   - Yeh **Test Runner** hai jo test files (`*.test.js`) ko dhoondta hai, `describe()` aur `it()` blocks ko sequentially execute karta hai.
2. **Chai (`^5.1.1`):**
   - Yeh **Assertion Library** hai. Is se hum check karte hain: `expect(res.status).to.equal(200)` ya `expect(note).to.have.property('title')`.
3. **Sinon (`^18.0.0`):**
   - Yeh **Mocking aur Spying** library hai. Yeh real database call kiye baghair database functions (`db.query`) ko fake response se substitute (mock) kar deti hai taake unit tests tez aur independent chalein.
4. **Supertest (`^7.0.0`):**
   - Yeh **Integration Testing** ke liye use hoti hai. Yeh Express app par actual HTTP requests (`GET`, `POST`, `PUT`, `DELETE`) bhejti hai aur response headers, status codes aur cookies verify karti hai.
5. **NYC / Istanbul (`^15.1.0`):**
   - Yeh check karti hai ke hamare tests ne backend code ki kitne percent lines aur functions ko cover kiya hai (Coverage Generator).

---

### Frontend Testing Stack (Jest + React Testing Library + Babel)

1. **Jest (`^29.7.0`):**
   - Yeh Facebook ka banaya hua **Test Runner aur Assertion Engine** hai jo frontend tests ko execute karta hai.
2. **React Testing Library (`@testing-library/react` ^16.0.0):**
   - Yeh React components ko virtual DOM (`jsdom`) mein render karta hai (`render(<NoteCard />)`), buttons ko dhoondta hai (`screen.getByRole('button')`), aur UI testing karta hai user ke perspective se.
3. **`@testing-library/user-event` (^14.5.2):**
   - User ke keyboard typing, mouse clicks, aur form submission events ko realistically simulate karta hai.
4. **`@testing-library/jest-dom` (^6.4.6):**
   - Custom matchers provide karta hai jaise `.toBeInTheDocument()`, `.toHaveClass()`, `.toBeDisabled()`.
5. **Babel (`babel-jest`, `@babel/preset-react`):**
   - JSX syntax (`<div>Hello</div>`) ko vanilla JavaScript mein convert karta hai taake Node environment mein Jest use samajh sake.

---

## 4. 🟢 Node.js Kahan aur Kaise Use Ho Raha Hai?

Node.js is project ka **Engine** hai. Yeh darj zail jagahon par use ho raha hai:

1. **Server Entry Point (`server/server.js`):**
   - Node process shuru hota hai, port 5000 par listen karta hai, aur unhandled exceptions catch karta hai.
2. **Express API Framework (`server/src/app.js`):**
   - Node HTTP module ke upar Express server chalata hai jo routing, JSON parsing aur cookies handle karta hai.
3. **MySQL Connection Management (`server/src/config/db.js`):**
   - Node environment ke andar `mysql2/promise` ka pool execute hota hai jo background mein TCP sockets maintain karta hai.
4. **Database Test Utility (`server/scripts/testDb.js`):**
   - Node CLI script jo database ping check karti hai.
5. **Environment Configuration (`dotenv`):**
   - Server start hote hi `.env` file ko Node ke `process.env` memory space mein load karta hai.
6. **Task Automation & Script Execution:**
   - Root aur child `package.json` scripts Node ke zariye cross-folder command orchestration karti hain.
7. **Build Tools Backend:**
   - Vite, Jest, Babel, aur Mocha sab Node.js runtime ke upar execute hote hain.

---

## 5. ⚛️ React Kahan aur Kaise Use Ho Raha Hai?

React poore **`client/`** folder ke andar frontend UI layer ke tor par use ho raha hai:

### 📂 React Folder Structure aur Uska Kaam:
```
client/src/
├── main.jsx              ➔ React ka root mount point (createRoot)
├── App.jsx               ➔ Central hub: Router, ThemeProvider, AuthProvider
├── pages/                ➔ Complete Views:
│   ├── DashboardPage.jsx ➔ Notes grid, Category filtering, Search bar, Notes CRUD
│   ├── LoginPage.jsx     ➔ User sign-in interface
│   ├── RegisterPage.jsx  ➔ Naye account creation ka form
│   ├── NoteDetailPage.jsx➔ Single note open karke read/edit karna
│   └── ProfilePage.jsx   ➔ User profile aur password update interface
├── components/notes/     ➔ Notes specific UI:
│   ├── NoteCard.jsx      ➔ Grid view mein note card (Pin, Favorite, Delete, Edit options)
│   ├── NoteEditor.jsx    ➔ Tiptap Rich Text WYSIWYG Editor (Bold, H1, H2, Lists, Formatting)
│   ├── NoteList.jsx      ➔ Empty states aur notes array ko map karke render karna
│   └── SearchBar.jsx     ➔ Search input bar with instantaneous feedback
├── components/common/    ➔ Shared Reusable UI:
│   ├── Navbar.jsx        ➔ Header with User avatar, theme switch, quick search trigger
│   ├── Sidebar.jsx       ➔ Categories list (General, Work, Personal, Ideas)
│   ├── CommandPalette.jsx➔ Keyboard shortcut (Ctrl + K) command modal
│   ├── ProtectedRoute.jsx➔ Guard jo check karta hai ke user login hai ya nahi
│   └── ThemeToggle.jsx   ➔ Dark / Light mode switch button
├── context/              ➔ Global State:
│   ├── AuthContext.jsx   ➔ User login status, user details, login/logout functions
│   └── ThemeContext.jsx  ➔ 'dark' ya 'light' class body par toggle karna
└── hooks/                ➔ Custom Hooks:
    ├── useAuth.js        ➔ AuthContext ko direct access karne ka hook
    ├── useNotes.js       ➔ Notes fetching, local state, error handling ka hook
    └── useDebounce.js    ➔ Search karte waqt har keystroke par API na bhejne ke liye 300ms delay
```

---

## 6. 🛣️ Routers Ka Jaiza: React Router DOM vs Express Router

Donon routers ka project mein alag alag role hai:

```
[User Browser]
      │
      ▼  (Page Navigation / URL Change: /dashboard)
[React Router DOM v6 (client/src/App.jsx)]  ──► Browser reload nahi hota, component render hota hai
      │
      ▼  (Background Data Fetch via Axios: GET /api/notes)
[Express Router (server/src/routes/notesRoutes.js)] ──► Server database se data lake JSON return karta hai
```

### A. Frontend Router (`client/src/App.jsx`):
* **Library:** `react-router-dom` (v6)
* **Components:** `<BrowserRouter>`, `<Routes>`, `<Route>`, `<Navigate>`
* **Role:** Single Page Application (SPA) navigation. Jab user `/login` se `/dashboard` par jata hai, page refresh nahi hota balke React Router DOM DOM update kar deta hai.
* **Protected Routes:** `<ProtectedRoute>` component wrap karta hai authenticated pages ko. Agar user login na ho toh foran `/login` par bhej deta hai.

### B. Backend Router (`server/src/routes/`):
* **Library:** `express.Router()`
* **Role:** REST API endpoints expose karna.
* **Mounted in `server/src/app.js`:**
  * `/api/auth` ➔ [authRoutes.js](server/src/routes/authRoutes.js) (Register, Login, Logout, Me)
  * `/api/notes` ➔ [notesRoutes.js](server/src/routes/notesRoutes.js) (CRUD, Import, Export)
  * `/api/users` ➔ [userRoutes.js](server/src/routes/userRoutes.js) (Profile & Password update)

---

## 7. 🗄️ MySQL Deep Dive: Files, Schema, aur Connection Pool

### 📁 MySQL Files:
1. **Schema File:** [database/schema.sql](database/schema.sql)
2. **Connection Pool File:** [server/src/config/db.js](server/src/config/db.js)
3. **Database Config Template:** [server/.env.example](server/.env.example) (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `JWT_SECRET`)
4. **Data Models:**
   - [server/src/models/userModel.js](server/src/models/userModel.js)
   - [server/src/models/notesModel.js](server/src/models/notesModel.js)

---

### 🔌 MySQL Kaise Connect Hai? (`server/src/config/db.js`)
Humne `mysql2/promise` use kiya hai jo Promise-based async/await syntax provide karta hai:

```javascript
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'notes_app',
  waitForConnections: true,
  connectionLimit: 10,   // Ek waqt mein 10 active connections ka pool
  queueLimit: 0,
});
```

### 🛡️ SQL Injection Prevention:
Database queries mein user input ko direct string concatenation ke sath nahi jora jata, balke **`?` placeholders (Prepared Statements)** use kiye jate hain:

```javascript
// ✅ 100% Safe Query:
/**
 * @param {number} userId
 * @param {string} category
 * @returns {Promise<Array<Record<string, unknown>>>}
 */
async function findNotes(userId, category) {
  try {
    const [rows] = await pool.execute(
      'SELECT * FROM notes WHERE user_id = ? AND category = ?',
      [userId, category]
    );
    return rows;
  } catch (error) {
    console.error('Could not query notes:', error);
    throw error;
  }
}
```

---

## 8. 🏗️ Project Management & 4-Layer Architecture

Backend mein industry-standard **4-Layer Architecture** follow ki gayi hai:

```
[HTTP Request] 
      │
      ▼
1. [Route Layer]        (server/src/routes/)        ➔ URL mapping & Middleware binding
      │
      ▼
2. [Middleware Layer]   (server/src/middleware/)    ➔ JWT verify, Validation, Rate Limiter
      │
      ▼
3. [Controller Layer]   (server/src/controllers/)   ➔ Request params lena, response codes bhejna
      │
      ▼
4. [Service Layer]      (server/src/services/)      ➔ Business logic, Passwords hash, Token generate
      │
      ▼
5. [Model Layer]        (server/src/models/)        ➔ Direct SQL queries & Database operations
      │
      ▼
[MySQL Database]
```

### Is Architecture Ka Faida:
- **Separation of Concerns:** Controller ko database ki SQL query ka pata nahi hota; Model ko HTTP request/response ka pata nahi hota.
- **Easy Testing:** Hum bina database ko touch kiye Services aur Controllers ko Sinon ke zariye mock karke test kar sakte hain.

---

## 9. 🛡️ Enterprise Security Implementations

| Security Feature | Implementation Mechanism | Faida / Attack Protected |
|:---|:---|:---|
| **HttpOnly Cookies** | `res.cookie('token', token, { httpOnly: true, sameSite: 'strict' })` | XSS script browser ke token ko steal nahi kar sakti. |
| **XSS Dual Shield** | Backend par `sanitize-html` aur frontend par `DOMPurify` | Malicious `<script>` tags HTML content se saaf ho jate hain. |
| **SQL Injection Shield** | `pool.execute` with `?` prepared statements | Hacker malicious SQL queries inject nahi kar sakta. |
| **Brute Force Guard** | `express-rate-limit` (10 requests / 15 mins on `/login`) | Dictionary aur automated password guessing attacks block hote hain. |
| **Password Security** | `bcrypt` with 12 salt rounds | Database leak hone par bhi passwords crack nahi ho sakte. |
| **Audit Logs Redaction** | Pino logger redact rules `['password', 'cookie', 'token']` | Server logs mein sensitive passwords print nahi hote. |

---

## 10. 🌿 Git 9-Branch Strategy (4-Week Submission Plan)

Humare project mein 9 clean Git feature branches hain jo 4 weeks ke roadmap ke mutabiq plan ki gayi hain:

```
main (Base)
  └── 1. feature/backend-setup       ──► PR #1 (🟢 OPEN - Week 1 Submission)
        └── 2. feature/auth          ──► PR #2 (Week 2 Submission)
              └── 3. feature/notes-crud    ──► PR #3 (Week 2 Submission)
                    └── 4. feature/logging-exception ──► PR #4 (Week 3 Submission)
                          └── 5. feature/react-frontend ──► PR #5 (Week 3 Submission)
                                └── 6. feature/testing    ──► PR #6 (Week 4 Submission)
                                      └── 7. feature/sonarqube  ──► PR #7 (Week 4 Submission)
                                            └── 8. feature/export-import ──► PR #8 (Optional Feature #1)
                                                  └── 9. feature/search-filter ──► PR #9 (Optional Feature #2)
```

> 📌 **Presentation Tip:** Evaluators ko batayein ke humne clean Git feature-branch workflow follow kiya hai jisme har week ka kaam separate branch aur dedicated Pull Request ke sath linked hai.

---

## 11. 🎯 Top 10 Viva & Presentation Questions (Panelist Q&A)

In 10 sawalaat ke jawabaat agar aap achi tarah samajh lein toh presentation mein koi bhi evaluator aapko confuse nahi kar sakta:

### Q1: Aapne MongoDB ki jagah MySQL kyun use kiya?
> **Answer:** *"Sir, hamara data structured aur relational tha — ek user ke multiple notes hote hain. MySQL foreign key constraint ke zariye referential integrity provide karta hai. Agar koi user delete ho, toh `ON DELETE CASCADE` ki wajah se uske notes database engine khud safely delete kar deta hai. Saath hi relational indexing search aur sorting ke liye zyada efficient hai."*

### Q2: JWT Token ko LocalStorage mein kyun nahi rakha?
> **Answer:** *"LocalStorage JavaScript ke liye globally accessible hota hai. Agar koi third-party library ya XSS attack ho, toh attacker `localStorage.getItem('token')` se token chori kar sakta hai. Isliye humne **HttpOnly, SameSite=Strict cookie** use ki hai jo JavaScript se access nahi ho sakti aur sirf browser ki network layer se secure headers ke sath jati hai."*

### Q3: Frontend aur Backend testing kis kis library se ho rahi hai?
> **Answer:**  
> - *"Backend par hum **Mocha** (Test runner), **Chai** (Assertions), **Sinon** (Mocks and stubs), **Supertest** (API endpoint HTTP integration testing), aur **NYC** (Code coverage) use kar rahe hain."*  
> - *"Frontend par hum **Jest** (Test runner), **React Testing Library** (Component DOM testing), **user-event** (User interactions), aur **Babel** use kar rahe hain."*

### Q4: Connection Pool kya hota hai aur single connection se behtar kyun hai?
> **Answer:** *"Single connection har API request par naya TCP handshake karta hai jisse latency barh jati hai aur traffic barhne par database crash ho sakta hai. Connection Pool 10 ready connections ka group bana kar rakhta hai. Request aane par connection borrow hota hai aur query complete hone par pool mein wapas return ho jata hai."*

### Q5: SQL Injection se bachne ke liye kya kiya gaya hai?
> **Answer:** *"Humne kabhi bhi SQL string concatenation nahi ki. Hum `mysql2/promise` ke `pool.execute()` method ko parameterized queries (`?` placeholders) ke sath chalate hain, jisse database engine queries ko pehle compile karta hai aur user input ko strictly data treat karta hai, code nahi."*

### Q6: XSS (Cross-Site Scripting) se bachne ke liye kya implement kiya hai?
> **Answer:** *"Humne two-layer defense lagayi hai: Backend par `sanitize-html` library malicious scripts aur dangerous attributes (jaise `<script>`, `onload=`) ko strip kar deti hai, aur Frontend par render karte waqt `DOMPurify` HTML ko sanitize karta hai."*

### Q7: SonarQube kis tarah code quality verify karta hai?
> **Answer:** *"Hum `nyc` (backend) aur `jest --coverage` (frontend) se `lcov.info` reports generate karke `sonar-scanner` ke zariye SonarQube server par bhejte hain, jo security vulnerabilities, bugs, code smells, aur duplication check karta hai."*

### Q8: Tiptap Editor ka kya faida hai?
> **Answer:** *"Normal textarea mein formatting nahi ho sakti. Tiptap ek headless, extensible rich-text framework hai jo user ko Bold, Italic, Headings, Bullet Lists aur Quotes likhne ki sahulat deta hai aur clean, structured HTML produce karta hai."*

### Q9: `useDebounce` hook ka kya maqsad hai?
> **Answer:** *"Jab user search bar mein type karta hai, agar har letter par backend API call jaye toh server par heavy load par sakta hai. `useDebounce` hook 300ms ka delay deta hai; jab user typing stop karta hai, sirf tab ek single optimized API call jati hai."*

### Q10: Project ko locally run karne ki main commands kya hain?
> **Answer:**  
> 1. Root se dependencies install: `npm run install:all`  
> 2. Environment setup: `server/.env.example` ko `server/.env` mein copy karein aur `JWT_SECRET` (startup ke liye mandatory) aur MySQL credentials (`DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`) set karein.  
> 3. Database initialize & migrate: `Get-Content database/schema.sql | mysql -u root -p` *(Note: `database/schema.sql` `notes_app` database ko target karta hai — `server/.env` mein `DB_NAME=notes_app` rakhein, ya agar custom database name use karna ho to `database/schema.sql` ke `CREATE DATABASE` aur `USE` statements ko bhi usi custom name ke mutabiq update karein.)* Uske baad repository root se `npm --prefix server run db:migrate` run karein (suitable `DB_MIGRATION_USER` / `DB_MIGRATION_PASSWORD` ya `DB_USER` / `DB_PASSWORD` credentials ke sath) taake `notes` columns aur `notes_revision_guard` trigger install ho jayein (ya `cd server` mein `npm run db:migrate` chalane ke baad `cd ..` karke root par wapas aayein).  
> 4. Backend run: `npm run dev:server` (Port 5000)  
> 5. Frontend run: `npm run dev:client` (Port 5173)  
> 6. Tests run: `npm run test:all` (aur integration tests ke liye `server/` mein `npm run test:integration`)

---
*Good Luck for your 10Pearls Shine Cohort 10 Presentation! 🚀*
