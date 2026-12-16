# Product Vision Statement
For people who want to find others who share their hobbies, HobbyHub is a mobile web app that helps users discover hobby communities, follow people and groups they care about, and find live hobby events happening near them. The app is designed around a personalized, interactive experience, with connected features that let users move easily between discovering hobbies, viewing profiles, messaging others, and exploring nearby events based on their passions. Unlike general-purpose social media, HobbyHub is organized entirely around shared interests, so it's easy to go from "I'm into this" to meeting people who are too.



# Team Members (and their usernames)
- [Lokeswar Gopikrishna](https://github.com/KStormC)
- [Tia Mathur](https://github.com/tiamathur)
- [Sally Hegab](https://github.com/sallyhegab)
- [Mya Pyke](https://github.com/myapyke123)

# Project Origins
HobbyHub started as our team's semester project for NYU's Agile Software Development & DevOps course. We noticed that people often struggle to find others nearby who share their niche interests, and existing social apps bury hobby content under everything else. HobbyHub is our attempt at a space built just for that.

The app's core features are a personalized Feed, user Profiles, Chat, a Discovery page for finding new hobbies and communities, a Following page, and a live Map of hobby events.
Want to contribute? Read our [CONTRIBUTING.md](./CONTRIBUTING.md) for our team norms, Git workflow, and setup instructions.

# Instructions for Building and Testing
## Back-end
1. `cd back-end`
2. `npm install`
3. `cp .env.example .env`
4. `npm run dev` (runs on http://localhost:3000)

## Front-end
In a second terminal:
1. `cd front-end`
2. `npm install`
3. `npm run dev`

## Tests
From `back-end/`:
- `npm test` runs the unit tests
- `npm run coverage` shows code coverage

# Other Information + Key Links
- [UX Design (app map, wireframes, prototype)](./UX-DESIGN.md)
- [Contributing guidelines](./CONTRIBUTING.md)
- [Product Backlog / Issues](https://github.com/agile-students-fall2026/generic-mern-stack-project-hobbyhub/issues)
- [License](./LICENSE.md)

## Running with Docker

### Requirements
- Docker Desktop installed and running
- A `.env` file in the `back-end` folder containing a valid
  MONGODB_URI and JWT_SECRET

### Starting the application

From the root directory, run:

```bash
docker compose up --build
```

Open http://localhost:8080 in your browser.

Docker Compose runs the frontend using Nginx and the
backend using Node.js. The backend connects to the
existing MongoDB Atlas database.

### Stopping the application

```bash
docker compose down
```

Environment variables and node_modules are excluded
from the Docker images using .dockerignore files.

## Production Deployment

**Live application:** [HobbyHub](http://45.55.89.36/)

HobbyHub is deployed on a DigitalOcean Droplet running Ubuntu 24.04. The frontend and backend run in Docker containers managed using Docker Compose.

### Deployment Architecture

- **Frontend:** React application built with Vite and served using Nginx.
- **Backend:** Node.js and Express API.
- **Database:** MongoDB Atlas, accessed using Mongoose.
- **Containers:** Docker Compose manages the frontend and backend services.
- **Persistent storage:** A Docker volume stores uploaded profile pictures.

The Docker Compose frontend is bound to `127.0.0.1:8080` on the Droplet. Public access requires the server's external web configuration.

### Reliability and Monitoring

Both containers use `restart: unless-stopped` to restart automatically after unexpected failures and when Docker starts following a server reboot.
Docker logs use the `json-file` driver, with a maximum file size of 10 MB and three retained files per container.
The production Droplet also has monitoring configured through DigitalOcean.

### Testing and Deployment Verification

The repository includes automated smoke tests to check frontend routes, backend health, API availability, and authentication.

From the repository root:

```bash
bash scripts/smoke-test.sh http://localhost:8080
```

For checks on the production Droplet, run the script against `http://127.0.0.1:8080`.
GitHub Actions workflows provide backend testing and frontend lint/build checks.
For Docker diagnostics, monitoring, and deployment verification instructions, see [Deployment Operations](./docs/deployment-operations.md).
Database credentials, JWT secrets, and other sensitive configuration are stored in private environment files and are not committed to Git.