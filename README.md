# CampusMart

**Live site:** http://157.245.217.216
## About This Project
**CampusMart** is a **student-to-student** service marketplace where students can offer their skills and find help from other students.

Our goal is to **connect students** who need help with students who can provide it. For example, if a student needs tutoring for a specific course but cannot attend the official tutoring sessions due to scheduling conflicts, they can use **CampusMart** to find other students who offer tutoring for that course.

Through **CampusMart**, we hope to give students **more opportunities** to find the help they need while allowing service providers to improve their skills, gain experience, and potentially build their early careers.

## Product Vision and MVP
Our vision is to **create a convenient platform** where students can share their talents and help each other within the university community.

For our MVP, we plan to focus on the following features:

1. Student Accounts: Allow students to register, sign in, verify their university email, and manage their profiles.

2. Service Listings: Allow students to create, edit, and manage service listings with descriptions, prices, and availability.

3. Service Discovery: Allow students to browse services by category, search for specific services, and filter or sort results.

4. Booking System: Allow students to request services, manage bookings, and accept or decline requests as service providers.

5. Reviews and Ratings: Allow students to leave reviews, ratings, and comments about services.

## Team Members
* Jean Park - [JunJunHue](https://github.com/JunJunHue)
* Rui Dong - [RuiDong1](https://github.com/RuiDong1)
* Colin Sung - [js10839](https://github.com/js10839)
* James Huang - [JamesHuang2004](https://github.com/JamesHuang2004)
* Jack Jiang - [jack-k-jiang](https://github.com/jack-k-jiang)

## How We Come Up With The Team
None of our team members originally proposed this project. However, after several team meetings and discussions, we decided to work on CampusMart together.

During these meetings, we discussed and finalized our main goals, target users, and initial features. We also established our team collaboration guidelines.

For more information about our team workflow and contribution guidelines, please refer to our [Contributing.md](./CONTRIBUTING.md)

## Project Setup
As part of our initial project setup, our team has:

1. Set up the shared GitHub repository.
2. Started updating project documentation, including README.md and CONTRIBUTING.md.
3. Organized GitHub Issues and labels for project management.
4. Discussed the initial project requirements and features.

## Project building and testing

### Settings

The back-end reads its settings from `back-end/.env`, which is never committed. Copy the example file and fill in the values:

```bash
cp back-end/.env.example back-end/.env
```

`MONGODB_URI` (the team's MongoDB Atlas connection string, shared in the team channel) and `JWT_SECRET` are required. Every setting is described in [`back-end/.env.example`](./back-end/.env.example).

### Back-end

Install Node.js and npm, then run:

```bash
cd back-end
npm install
npm run dev
```

The server will be available at http://localhost:3000. To run it without automatic restarts, use `npm start` instead of `npm run dev`.

MONGODB_URI=your_mongodb_atlas_connection_string
JWT_SECRET=your_jwt_secret

In a second terminal, run:

```bash
cd front-end
npm install
npm run dev
```

Open http://localhost:5173. The Vite dev server forwards `/api` requests to the back-end on port 3000, so start the back-end first.

### Tests

```bash
cd back-end
npm test          # mocha and chai tests
npm run coverage  # tests with a c8 coverage report

cd ../front-end
npm run lint
```

## Running with Docker

With [Docker](https://docs.docker.com/get-docker/) installed and `back-end/.env` in place, start the whole app from the repository root:

```bash
docker compose up -d --build
```

The site is served at http://localhost. nginx serves the built front-end and forwards `/api` to the back-end container. Uploaded photos are kept in the `uploads` Docker volume, so they survive rebuilds. Stop the app with `docker compose down`.

## Deployment

The app runs on a Digital Ocean Droplet with Docker.

1. Create an Ubuntu Droplet from the Docker image in the Digital Ocean Marketplace, and add your SSH key.
2. Allow the Droplet's IP address in MongoDB Atlas under **Network Access**.
3. On the Droplet, clone the repository and create `back-end/.env` with the team's settings (shared in the team channel, never committed):
   ```bash
   git clone https://github.com/agile-students-fall2026/generic-mern-stack-project-CampusMart.git CampusMart
   cd CampusMart
   nano back-end/.env
   ```
4. Start the app with `docker compose up -d --build`. It is then live at `http://<droplet-ip>`.
5. Check that it is running and connected to the database:
   ```bash
   curl http://<droplet-ip>/api/health
   ```

Keep `NODE_ENV` unset until the site is served over HTTPS: in production mode, session cookies are only sent over HTTPS, so logging in over plain HTTP would not work.

### Continuous integration and deployment

- **CI** (`.github/workflows/ci.yml`) runs the back-end tests and the front-end lint and build on every push and pull request.
- **CD** (`.github/workflows/deploy.yml`) redeploys the Droplet after CI passes on `master`. It needs these repository secrets under **Settings → Secrets and variables → Actions**:
  - `DROPLET_HOST`: the Droplet's IP address
  - `DROPLET_USER`: the SSH user, for example `root`
  - `DROPLET_SSH_KEY`: a private key whose public key is in the Droplet's `~/.ssh/authorized_keys`
  - `DROPLET_APP_FOLDER` (optional): where the repository is cloned on the Droplet, `CampusMart` by default

### Restart the backend
```bash
cd ~/generic-mern-stack-project-CampusMart
git pull origin master

cd front-end
npm install
npm run build

cd ../back-end
npm install
pm2 restart campusmart --update-env
```

## Live Deployment

CampusMart is deployed on a DigitalOcean Droplet.

[Access CampusMart](http://104.248.5.102:3000)

