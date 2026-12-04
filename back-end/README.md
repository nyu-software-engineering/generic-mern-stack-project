# ApplyTrack back-end

Express.js server for ApplyTrack, storing its data in MongoDB Atlas through mongoose. To install and run it, see [Building and Testing](../README.md#building-and-testing) in the main README.

```
app.js            the Express app: middleware, the static route, and which router handles which URL
server.js         connects to MongoDB, then starts app.js on the PORT from .env
db.js             connectToDatabase(), disconnectFromDatabase(), isDatabaseConnected()
models/           one mongoose model per collection (User, PasswordReset, LoggedOutToken so far)
  index.js        import every model from here: import { User } from '../models/index.js'
  shared.js       idField() for readable string ids ("user-3f9c2a1b") and toJSON (_id -> id)
data/
  *.json          the demo data (users, applications, events)
  seed.js         seedDatabase(): clears the database and loads the demo data
  store.js        Sprint 2's in-memory applications and events. Deleted once every route uses the models
scripts/
  seed.js         npm run seed
middleware/
  errors.js       httpError(), notImplemented, and the handlers for 404s and errors
  requireAuth.js  runs before private routes: checks the login token and loads req.user from the database
  validate.js     validate(): checks request data with express-validator before it's saved
routes/           one router per area; each route lists its owner and issue number
public/           files served at /static, e.g. public/images/logo.svg -> /static/images/logo.svg
utils/
  auth.js         password hashing, login tokens (JWT), logOutToken(), findUserByEmail()
  ids.js          newId(), todayString()
  validation.js   isBlank(), isValidEmail(), isValidPassword()
test/             mocha + chai tests (*.test.js); setup.js starts a test database and loads the demo
                  data before every test, helpers.js has authHeader() and DEMO_USER_ID
```

## Setting up the database

The database is a free MongoDB Atlas cluster. **One person** creates it and shares the connection string; everyone else only needs step 4.

1. At [mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas), create a free cluster (M0).
2. **Database Access:** add a database user with a password (role: "Read and write to any database").
3. **Network Access:** add `0.0.0.0/0` (allow access from anywhere), so every teammate and, in Sprint 4, the deployed server can connect.
4. **Connect > Drivers** gives a connection string. Put `applytrack` before the `?` as the database name, and the user's password in place of `<password>`. Post it in the team channel (never in git). Each of us adds it to `back-end/.env`:

   ```
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/applytrack?retryWrites=true&w=majority
   ```

5. Load the demo data once with `npm run seed` (in `back-end/`). Then log in as **alex.morgan@university.example** / **password123**.

`npm run seed` deletes everything in the database and loads the demo data again, so run it whenever the data gets messy, and tell the team first: we all share one database.

When the server starts, it prints `Connected to MongoDB database "applytrack"`. If it can't connect, it says why and stops. Usually `MONGODB_URI` is missing, the password is wrong, or Network Access doesn't allow your IP. `GET /api/health` also shows `"database": "connected"`.

## Sprint 3: who does what

Accounts, logging in and `requireAuth` use MongoDB. The other routes that haven't moved yet still use Sprint 2's in-memory `db` from `data/store.js`. Each of us writes the model for our data and changes our routes to use it, following the steps below. The URL, request and response stay the same, so the front-end doesn't change.

| Person | Files | Work |
| --- | --- | --- |
| Kumneger (goes first) | `server.js`, `db.js`, `.env.example`, `package.json`, `models/User.js`, `routes/auth.js`, account routes in `routes/users.js`, `middleware/requireAuth.js`, `test/setup.js`, `test/helpers.js` | Atlas, mongoose, express-validator and test database setup (this guide). User model. Sign up, log in, log out, forgot and reset password (#6, #11, #58) and your account (#36) on MongoDB; `requireAuth` loads the user from the database. |
| Estifanos | `models/Application.js` (new), his routes in `routes/applications.js` and `routes/users.js`, `utils/reminders.js` | Application model, including `offer` and `archived`. List and filter (#63), details (#39), archive (#18), offer (#16), job link (#67). Notification settings and reminders (#75). Validation on the offer and notification settings routes. |
| Bertin | his routes in `routes/applications.js`, `routes/resumes.js`, `routes/export.js`, `utils/exportFile.js` | Create, duplicate check, edit, delete (#1, #17, #43, #46, #49). Interview rounds (#15) as a list inside the application. Resume details in MongoDB (#54). Export reads from MongoDB (#78). Validation on create and edit. |
| Ryan | `models/Event.js` (new), `routes/events.js`, `routes/statistics.js` | Event model. All 5 events routes (#74, #76). Statistics from MongoDB queries (#77). Validation on event create and edit. |

**Bertin needs the Application model and Ryan's statistics read applications**, so Estifanos, push `models/Application.js` in its own small pull request first. **Move routes that share data close together in time.** A route that reads from MongoDB won't see something a route still using `db` just created, and the other way round. For example, if "create application" saves to MongoDB but "list applications" still reads `db`, a new application won't show up in the list. Each test runs alone, so they still pass, but click through the screens with both servers running before you open your pull request. Once nothing imports `data/store.js`, we delete it.

Private routes need a login token: the front-end sends it automatically after you log in, and `requireAuth` responds 401 without it. Inside your route, `req.user` is the logged-in user's mongoose document, loaded from the database on every request. Use `req.user.id` to find their data. To change the account, set the field and save: `req.user.notificationSettings.interviewReminders = false; await req.user.save()`. To try a private route with `curl` or Postman, log in first and send the token you get back:

```bash
curl -X POST http://localhost:3000/api/auth/login -H "Content-Type: application/json" -d '{"email":"alex.morgan@university.example","password":"password123"}'
curl http://localhost:3000/api/applications/app-1 -H "Authorization: Bearer <token from the first response>"
```

## Moving a route to the database, step by step

Example: `GET /api/applications/:id` in `routes/applications.js`.

**0. Write the model (if it's yours).** Copy the pattern from `models/User.js`: one field per property in the JSON file, `_id: idField('app')` so ids stay readable, `toJSON` so responses use `id`, and a `user` field for the owner:

```js
import mongoose from 'mongoose'
import { idField, toJSON } from './shared.js'

const applicationSchema = new mongoose.Schema(
  {
    _id: idField('app'),
    user: { type: String, ref: 'User', required: true, index: true }, // the account it belongs to
    company: { type: String, required: true, trim: true },
    status: { type: String, enum: ['applied', 'online-assessment', 'recruiter-screen', 'interview', 'offer', 'rejected'], default: 'applied' },
    archived: { type: Boolean, default: false },
    // ... every other field in data/applications.json
  },
  { timestamps: true, toJSON },
)

export const Application = mongoose.model('Application', applicationSchema)
```

Export it from `models/index.js`, and load the demo data for it in `data/seed.js` (the comment there shows how), so the tests and `npm run seed` include it. Keep dates as `"YYYY-MM-DD"` strings like the JSON files.

**1. Use the model instead of `db`.** Before (Sprint 2):

```js
import { db } from '../data/store.js'

router.get('/:id', (req, res) => {
  const application = db.applications.find((item) => item.id === req.params.id)
  if (!application) throw httpError(404, 'Application not found')
  res.json(application)
})
```

After (Sprint 3):

```js
import { Application } from '../models/index.js'

router.get('/:id', async (req, res) => {
  const application = await Application.findOne({ _id: req.params.id, user: req.user.id })
  if (!application) throw httpError(404, 'Application not found')
  res.json(application) // sent with `id` instead of `_id`, like before
})
```

- **Add `async`, and `await` every database call.** Express 5 still catches errors from `async` routes, so `throw httpError(...)` works the same.
- **Always filter by `user: req.user.id`.** In Sprint 2 everyone saw the same data; now each application and event belongs to one account, and nobody may see or change someone else's. If an id belongs to another user, respond 404, as if it didn't exist.
- `_id` is the id in the database. You can still read it as `application.id` in your code.

**Common operations** (all need `await`):

| Sprint 2 (`db`) | Sprint 3 (model) |
| --- | --- |
| `db.applications.filter(...)` | `Application.find({ user: req.user.id, archived: false })` |
| `db.applications.find(...)` | `Application.findOne({ _id: id, user: req.user.id })` |
| `db.applications.push(application)` | `Application.create({ ...fields, user: req.user.id })` |
| change fields, then nothing | change fields on the document, then `await application.save()` |
| `db.applications = db.applications.filter(...)` | `Application.deleteOne({ _id: id, user: req.user.id })` |
| `.length` of a filtered list | `Application.countDocuments({ user: req.user.id })` |
| sort the array | `Application.find(...).sort({ dateApplied: -1 })` |

Filter on fields inside lists or objects with a dot: `Event.find({ user: req.user.id, 'reminder.enabled': true })`. Interview rounds are inside the application: `application.interviewRounds.push(round)`, `application.interviewRounds.id('round-1')`, then `await application.save()`.

**2. Check the data with express-validator** before saving it (a course requirement). Put `validate(...)` from `middleware/validate.js` before the handler, with one rule per field the route accepts:

```js
import { body } from 'express-validator'
import { validate } from '../middleware/validate.js'

router.post(
  '/',
  validate(
    body('company').isString().trim().notEmpty().withMessage('Company is required'),
    body('position').isString().trim().notEmpty().withMessage('Position is required'),
    body('status').optional().isIn(Object.keys(STATUS_LABELS)) // STATUS_LABELS from utils/labels.js
      .withMessage('Choose a valid status'),
  ),
  async (req, res) => {
    const { company, position, status } = req.body // only the fields this route accepts
    const application = await Application.create({ company, position, status, user: req.user.id })
    res.status(201).json(application)
  },
)
```

If a rule fails, the route doesn't run and the browser gets `400 { "error": "Company is required" }`, the same format as `httpError`. Keep the error messages your route already has, so the front-end and your tests don't change. Still copy only the fields the route allows (like `EDITABLE_FIELDS` in `routes/events.js`) instead of saving all of `req.body`.

The models also refuse missing required fields and unknown statuses, but that check happens late and gives a developer-style message, so validate first.

**3. Update your tests.** `test/setup.js` loads the demo data into a test database before every test, so most tests keep working once the route uses the model. Change any test that reads or changes `db` directly to use the model:

```js
import { Application } from '../models/index.js'

it('archives the application', async () => {
  await request.execute(app).post('/api/applications/app-1/archive').set(authHeader())
  const saved = await Application.findById('app-1')
  expect(saved.archived).to.equal(true)
})
```

Add a test that another account can't see or change your data (expect 404). Run `npm test`, then `npm run coverage` to see which lines your tests reach. Each of us needs tests that cover at least 10% of the back-end code.

**4. Try it in the app.** With both servers running, open the screens that use your routes and check that they still work, that changes are still there after restarting the back-end, and that a second account you sign up with doesn't see the demo account's data.

## Rules

- Never commit `.env`. It holds the database password and the login token secret. Add any new setting to `.env.example` with a placeholder value, and post real values in the team channel.
- Don't send passwords back in any response. The User model leaves out `passwordHash` automatically.
- Tests use their own throwaway database (`mongodb-memory-server`), never the Atlas one. The first `npm test` downloads MongoDB once, which takes about a minute.
- Keep each change on a feature branch and open a pull request to `master`.
