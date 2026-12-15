# Hotel Planner: Hotel Tracking App

Hotel Planner is a web app for travelers who want to organize, track, and archive their hotel stays. Travelers will be able to log active reservations for quick access to key information, record notes to reflect their personal experiences, and archive their travel history for them to see again in the future.

---

## Live Website

[Visit Hotel Planner](https://138-197-111-226.sslip.io)

## Deployment

Hotel Planner is deployed on a DigitalOcean Droplet using
Docker Compose with two containers:

- **Frontend:** Caddy serves the React application over HTTPS.
- **Backend:** Node.js and Express handle API requests.

The application uses MongoDB Atlas for database storage.

---

## Product Vision

To allow travelers with a centralized web application to track active hotel reservations and store past stays into a searchable personal archive that contains recordings of a traveler's experiences at each hotel.

---

## App Lists

Hotel Planner keeps each traveler's hotels in three lists:

- **Saved Hotels** are for unique hotels you want to remember or book later. Each hotel can only be saved once, and you can add notes and up to 5 photos to it. A saved hotel can be booked from the saved page.
- **Current Bookings** are for hotels you have booked. Each booking keeps its check-in and check-out dates and times so the key information is easy to find. A booking can also be added to your saved hotels.
- **Archived Stays** track each past stay and its data. When a booking's check-out date has passed, it is moved to the archive automatically, or you can archive it yourself. The archive is shown on the profile page, where you can filter your stays by year.

---

## Team Members

Amy - [GitHub Profile](https://github.com/aaamy242)

Jiayu - [GitHub Profile](https://github.com/ubique888)

Ryan - [GitHub Profile](https://github.com/ryanwlin)

Aaron - [GitHub Profile](https://github.com/Aaron-982)

---

## Contributing.md

Instructions for contributions: [Contributing.md](https://github.com/agile-students-fall2026/generic-mern-stack-project-hotel_planner/blob/master/CONTRIBUTING.md)

---

## Run Hotel Planner locally

Install Node.js 22 LTS (22.13.0 or newer in the 22.x series) and Git. Node.js includes npm. The app stores its data in MongoDB Atlas, so you need a `.env` file before you start the backend.

### 1. Get the code

If you already have the repository, open its folder in your terminal and skip the clone.

```bash
git clone https://github.com/agile-students-fall2026/generic-mern-stack-project-hotel_planner.git
cd generic-mern-stack-project-hotel_planner
```

### 2. Add the `.env` file

Credentials are not stored in version control. Get the `.env` file from the team's messenger channel and put it in the `back-end` folder (`back-end/.env`). It contains:

| Variable                           | Purpose                                                                    |
| ---------------------------------- | -------------------------------------------------------------------------- |
| `MONGODB_URI`                      | MongoDB Atlas connection string                                            |
| `JWT_SECRET`                       | Secret used to sign login tokens                                           |
| `GOOGLE_PLACES_API_KEY`            | Google Places key for hotel search (optional, sample hotels are used without it) |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | Gmail account that sends password reset emails                             |
| `FRONTEND_URL`                     | Frontend address used in reset links, usually `http://localhost:5173`      |

Atlas only accepts connections from allowed IP addresses. If the backend can't connect, ask a team admin to add your IP address under **Network Access** in Atlas.

### 3. Start the backend

In the first terminal, start from the folder containing this README.

```bash
cd back-end
npm install
npm run dev
```

Leave this terminal running. The API listens on port `3000`, and you should see `Connected to MongoDB database: hotel_planner`.

To load the demo user and sample data into the database, run this once in `back-end`:

```bash
node seed.js
```

### 4. Start the frontend

Open a second terminal in the folder containing this README.

```bash
cd front-end
npm install
npm run dev
```

Leave this terminal running too. Open the address Vite prints, usually [http://localhost:5173](http://localhost:5173). Sign in with the demo email `test@hotelplanner.com` and password `password123`, or create your own account, then try searching for `paris`.

Run `npm install` on first setup or when dependencies change. Press **Ctrl+C** in each terminal to stop the servers.

### 5. Build and test

On every push and pull request, GitHub Actions runs the [CI workflow](.github/workflows/ci.yml) to build the frontend and run the backend tests.

To build the frontend, run `npm run build` in `front-end`. To run backend tests, run `npm test` in `back-end`, and run `npm run coverage` to see code coverage. The tests use an in-memory MongoDB database, so they never touch Atlas, and they run without the Google API key or sending real emails. See the [backend README](back-end/readme.txt) for coverage.

### Current pages

| Path               | Page                                                     |
| ------------------ | -------------------------------------------------------- |
| `/`                | Home, search, and current bookings (edit, archive, save) |
| `/results`         | Search results                                           |
| `/hotel/:id`       | Hotel details (save or book)                             |
| `/saved`           | Saved hotels (notes, photos, book, delete)               |
| `/profile`         | Profile and past stays                                   |
| `/signin`          | Sign in                                                  |
| `/signup`          | Sign up                                                  |
| `/forgot-password` | Request a password reset email                           |
| `/reset-password`  | Set a new password from the reset link                   |

All pages except sign in, sign up, and the password reset pages require you to be signed in.