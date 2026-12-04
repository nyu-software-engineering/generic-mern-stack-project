# ApplyTrack

ApplyTrack is a mobile-first web application that helps college students organize and manage their internship and job applications in one place.

> **Status:** In development. This README is updated as the project moves through each sprint.

---

## Product Vision Statement

**For** college students actively applying to internships and full-time jobs, **who** struggle to keep track of dozens of applications spread across emails, company portals, spreadsheets, and notes, **ApplyTrack** is a mobile-first web application **that** gives them one central place to record every application, follow its status, remember important deadlines, and see how their recruiting season is going. **Unlike** spreadsheets or general-purpose note-taking apps, **ApplyTrack** is built specifically for the recruiting process, with a status pipeline, reminders, and recruiting statistics designed around how students actually apply.

---

## What and Why?

Students applying to internships often send out dozens of applications at the same time. After a while, it becomes difficult to remember which companies they applied to, when they applied, and what stage each application is currently in. Important information can be spread across emails, company application portals, spreadsheets, and personal notes. This can make an already stressful recruiting process even harder to manage.

ApplyTrack solves this problem by giving students one central place to track their entire recruiting process. Instead of searching through emails or trying to remember the status of an application, students can quickly open the app and see everything they need to know.

## For Whom?

The main users of ApplyTrack are college students who are actively applying for internships and full-time jobs. Our initial users are students at NYU, including friends and classmates who are currently going through the recruiting process.

These students are a good initial user group because many of them apply to a large number of positions during a recruiting season and already need some way to organize their applications. We gather feedback from real students throughout development and use it to improve the application.

## How?

- **Accounts:** Students create an account so their applications are saved and private.
- **Applications:** For every job or internship, students can save the company, position, application date, job link, location, notes, recruiter contact, and the resume they used.
- **Status pipeline:** Each application has a status that is updated as the student moves through the process:

  **Applied → Online Assessment → Recruiter Screen → Interview → Offer / Rejected**

- **Dashboard:** An overview of all applications, with search, filtering, and sorting by company, status, or date.
- **Dates and reminders:** Students track online assessment deadlines, interviews, and follow-ups, and get reminded so they don't miss them.
- **Recruiting statistics:** Total applications submitted, number that led to interviews, response rate, and active applications.
---

## Core Team
 
- [Bertin](https://github.com/Bertin-Ir)
- [Kumneger](https://github.com/ken11235)
- [Ryan](https://github.com/Exlanious)
- [Estifanos](https://github.com/Estifanos-Wassie)

---
## History

ApplyTrack started as a team project for the [Agile Software Development and DevOps](https://knowledge.kitchen/content/courses/agile-development-and-devops/syllabus/) course at NYU in Fall 2026. 

## Contributing

We welcome contributions from team members and other students. Please read [CONTRIBUTING.md](./CONTRIBUTING.md) before getting started. It explains our team norms, Git workflow, and how to submit changes.

---

## Building and Testing

The app has two parts:

- `front-end/`: a [React](https://react.dev) app built with [Vite](https://vite.dev).
- `back-end/`: an [Express.js](https://expressjs.com) server that the front-end gets its data from. It stores the data in a [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) database through [mongoose](https://mongoosejs.com).

### Prerequisites

- [Node.js](https://nodejs.org) **20.19 or newer** (check with `node -v`). If you use [nvm](https://github.com/nvm-sh/nvm), run `nvm use` inside `front-end/` or `back-end/`.
- [Git](https://git-scm.com)

### Setup

```bash
git clone https://github.com/agile-students-fall2026/generic-mern-stack-project-applyTrack.git
cd generic-mern-stack-project-applyTrack

cd back-end
npm install
cp .env.example .env   # on Windows: copy .env.example .env
# then open .env and set MONGODB_URI to the connection string from the team channel

cd ../front-end
npm install
```

### Running the app locally

Run the back-end and the front-end at the same time, in two terminals:

```bash
# terminal 1
cd back-end
npm run dev      # http://localhost:3000, restarts when you save a file
```

```bash
# terminal 2
cd front-end
npm run dev      # http://localhost:5173
```

Open http://localhost:5173. The front-end forwards API requests to the back-end for you. The app is designed for phones; on a computer, use your browser's mobile view for the best experience.

To look around, log in with the demo account **alex.morgan@university.example** / **password123**, or create your own account on the Sign Up screen.

The demo account comes from `npm run seed` (in `back-end/`), which resets the database to the demo data. To create the database or fix a connection problem, see [Setting up the database](back-end/README.md#setting-up-the-database). During Sprint 3, routes move from Sprint 2's in-memory data to the database one at a time; data still kept in memory resets when the back-end restarts.

### Back-end commands

Run inside `back-end/`:

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the server and restarts it whenever you save a file |
| `npm start` | Starts the server |
| `npm run seed` | Resets the database in `MONGODB_URI` to the demo data (deletes everything else) |
| `npm test` | Runs the unit tests (mocha + chai) against a throwaway test database, never the real one |
| `npm run coverage` | Runs the tests and shows how much of the code they cover (c8) |

See [back-end/README.md](back-end/README.md) for how the back-end is organized and how to add a route.

### Front-end commands

Run inside `front-end/`:

| Command | What it does |
| --- | --- |
| `npm run lint` | Checks the code for problems |
| `npm run build` | Builds the production version into `front-end/dist/` |
| `npm run preview` | Serves the production build locally |

## Relevant Links/Materials
- [Figma prototype](https://www.figma.com/proto/9EX5tzYDrlj3Gzjzbx0MYe/applytrack-wireframe?node-id=0-1&t=Lk0LxVGaovkle1CD-1)
- [App map](ux-design/ApplyTrack_app_map.png)

