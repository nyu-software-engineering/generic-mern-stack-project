# Sublet Search

Sublet Search is a mobile-friendly web application designed to help students and other renters find and advertise short-term housing. It brings sublet listings, property details, saved listings, user profiles, reviews, and communication features into one platform.

This project is developed for the Fall 2026 Agile Software Development & DevOps course at New York University.

## Product Vision

For students and renters seeking temporary housing, Sublet Search aims to provide an accessible way to discover available sublets, compare options, and communicate with people offering properties.

Instead of relying on scattered social media posts and disconnected listing platforms, users can find relevant housing information in one organized application.

We are developing the application incrementally using Scrum practices, including user stories, sprint planning, automated testing, code reviews, and stakeholder feedback.

## Features

The application includes frontend components and backend APIs for:

- Browsing sublets and viewing listing details.
- Creating and managing listings with photos.
- Saving and removing favorite listings.
- Signing up, logging in, and managing a user profile.
- Managing mock verification and payment-method information.
- Submitting, viewing, and liking user reviews.
- Messaging and conversations.

These features are being integrated and tested across the frontend and backend. Map-based exploration is part of the longer-term product vision.

## Technology Stack

- **Frontend:** React, Vite, JavaScript, and Axios.
- **Backend:** Node.js, Express, MongoDB Atlas, Mongoose, and JWT authentication.
- **Testing and development:** Mocha, Chai, Chai HTTP, c8, ESLint, and GitHub.

## Project Structure

```text
generic-mern-stack-project-sublet-search/
├── front-end/       # React application
├── back-end/        # Express API, Mongoose models, seed data, and tests
├── ux-design/       # UX design resources
├── README.md
└── CONTRIBUTING.md
```

## Getting Started

### Prerequisites

- Node.js and npm. Frontend development has been tested with Node.js 24.
- Git.
- Access to a MongoDB Atlas cluster and a database user with read/write access to the development database.

### 1. Clone the repository

```bash
git clone https://github.com/agile-students-fall2026/generic-mern-stack-project-sublet-search.git
cd generic-mern-stack-project-sublet-search
```

### 2. Install backend dependencies

```bash
cd back-end
npm install
```

### 3. Configure MongoDB Atlas

1. Use the team's Atlas development cluster or create a free Atlas cluster.
2. In Atlas, add the public IP address of the computer running Express to the project's **IP Access List**.
3. Use a MongoDB database user with read/write access to the development database.
4. On the cluster page, choose **Connect → Drivers → Node.js** and copy the Atlas connection string.
5. Create a file named `.env` inside `back-end/`. Use the template below and replace the placeholders with your database credentials, cluster host, database name, and JWT secret.

```dotenv
MONGODB_URI=mongodb+srv://YOUR_DB_USER:YOUR_ENCODED_PASSWORD@YOUR_ATLAS_HOST/sublet_search_dev?retryWrites=true&w=majority
JWT_SECRET=REPLACE_WITH_A_RANDOM_SECRET
PORT=3000
```

Use the Atlas-provided host and the database name agreed upon by the team. Percent-encode reserved characters in the database password before putting it in the URI. Generate a local JWT secret with `openssl rand -hex 32` and paste the output into `JWT_SECRET`.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Required. Atlas connection string for the development database. |
| `JWT_SECRET` | Required. Secret used to sign and verify authentication tokens. |
| `PORT` | Optional. The backend defaults to `3000`, which matches the Vite proxy. |

The backend loads these variables with `dotenv`. Git ignores `back-end/.env`. Keep real credentials out of the README and version control. Share any required `.env` with course staff through the private team channel.

### 4. Seed demo data (optional)

**The seed command replaces all users and listings in the database selected by `MONGODB_URI`.** Check the database name and run it only against a disposable demo database.

From `back-end/`, run:

```bash
npm run seed
```

After seeding, sign in with `nana@nyu.edu` or `morgan@nyu.edu` and the demo password `password123`. These are synthetic accounts for the demo.

### 5. Start the backend

From `back-end/`, run:

```bash
npm run dev
```

Wait for `MongoDB connected` and the server startup message. The Express API runs at `http://localhost:3000` by default. Keep this terminal running.

### 6. Start the frontend

Open a second terminal, navigate to the repository root, and run:

```bash
cd front-end
npm install
npm run dev
```

Open the URL printed by Vite, usually `http://localhost:5173`. Keep both servers running. Vite forwards `/api` requests to the Express backend on port `3000`.

## Testing

### Backend automated tests

From `back-end/`, run:

```bash
npm test
```

The suite uses Mocha, Chai, and Chai HTTP. The command runs c8 to report coverage. The test setup starts a disposable MongoDB instance using `mongodb-memory-server`, so the suite does not require Atlas credentials or a `.env` file. The first run may need internet access to download the MongoDB binary.

### Frontend lint and build

From `front-end/`, run:

```bash
npm run lint
npm run build
```

ESLint checks the frontend source. Vite writes the production build to `front-end/dist/`.

### Manual testing

Use two separate demo accounts to verify account-specific behavior. For example, save a listing as the first account, reload to confirm it is still saved, and sign in as the second account to verify it has its own saved list. Restart Express and check that database-backed records are still available.

## Current Development Limitations

Sublet Search is an academic prototype.

- Payment methods are for demonstration only. The app does not process real payments.
- Password recovery is a mock request flow.
- Some features, including lease-document workflows, are still undergoing integration and testing.

## Team Members

- [nianordv](https://github.com/nianordv)
- [jl15113](https://github.com/jl15113)
- [kh-noma](https://github.com/kh-noma)
- [tristange123](https://github.com/tristange123)

## Development Workflow

The team follows an Agile/Scrum workflow. Development tasks are organized using GitHub Issues and sprint planning. Features and fixes are developed on separate branches and submitted through pull requests.

Before merging changes, verify the relevant functionality, run the tests, and follow the [contribution guidelines](CONTRIBUTING.md).

## Project Resources

- [UX Design Documentation](UX-DESIGN.md)
- [App Map](ux-design/app-map.png)
- [UX Design Files](ux-design/)
- [GitHub Issues](https://github.com/agile-students-fall2026/generic-mern-stack-project-sublet-search/issues)