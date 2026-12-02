# Doin Sprint 3 - MongoDB Database Architecture

Related issue: #160
Based on the shared architecture in #91 and the Sprint 2 contracts in
`docs/user-profile-data.md` and `docs/event-api-contracts.md`.

Sprint 3 moves the shared in-memory store to MongoDB Atlas, integrated
with Mongoose, following the course requirements in
`instructions-3-database.md`. The Sprint 2 field names, ID conventions,
and public response shapes do not change. This document is the agreement
every developer implements against, so the models in #165, #176, and
#182 fit together without conflicting data structures.

## 1. Collections

There are three collections, one per Mongoose model. Each model lives in
its own file in `back-end/src/models/`, the layout PR #196 already uses
for the Event model.

| Collection | Model file | Owner task |
| --- | --- | --- |
| users | `back-end/src/models/User.js` | #165 |
| events | `back-end/src/models/Event.js` | #176 |
| connectionRequests | `back-end/src/models/ConnectionRequest.js` | #182 |

Interests and event categories are not collections. They are fixed
reference lists that stay in code as shared constants (section 6) and
are enforced by schema enums.

## 2. IDs and References

This is the one convention every model must follow exactly.

- IDs are strings everywhere, as in Sprint 2. Nothing stores a numeric
  ID, and no field uses MongoDB ObjectIds.
- Each schema declares its own string ID:
  `_id: { type: String, default: () => randomUUID() }`.
  New users, events, and connection requests all get a server generated
  UUID string, which is what the Sprint 2 code already does with
  `randomUUID()`.
- Seed documents keep their readable IDs (`user-alex`, `event-1`), so
  seed data, tests, and examples keep working unchanged.
- References between documents are string fields holding the other
  document's ID, declared with `ref` so Mongoose population works:
  `organizerId`, `attendeeIds`, `senderId`, `recipientId`.
- Relationships are always references, never copies. Profile data is
  never duplicated into events or connection requests (the rule from
  #97). The only embedded data is the small data that is always read
  with its owner and never shared: a user's `credentials` subdocument
  and the `interests` string array.

### Change to PR #196 (the only contract change in this document)

The Event model in PR #196 declares `organizerId` and `attendeeIds` as
`ObjectId` references. That conflicts with the Sprint 2 contracts, which
require string IDs everywhere, and with the seed data, whose user IDs
(`user-alex`) are not ObjectIds. In the merged model these two fields
become string references:

```js
organizerId: { type: String, ref: "User", required: true }
attendeeIds: [{ type: String, ref: "User" }]
```

Everything else in PR #196 (fields, enums, validators, and indexes)
already matches this architecture and is adopted as written.

## 3. Serialization

- API responses keep the exact Sprint 2 shapes. The shared serializers
  in `back-end/src/shared/serializers.js` remain the one place that
  builds public shapes.
- Every schema sets a `toJSON` transform that renames `_id` to `id` and
  removes `__v`, so a stored document serializes to the same object the
  in-memory store returned in Sprint 2.
- `email` and `credentials` are stored on the user document and never
  serialized. The public user shape stays the eight fields listed in
  `docs/user-profile-data.md`.
- Responses return the object or array directly, with no wrapper, and
  errors keep the shared shape: an `error` object with `code` and
  `message`, with the matching HTTP status code.

## 4. User Schema (users)

Field meanings are defined in `docs/user-profile-data.md`. The Mongoose
schema stores exactly the Sprint 2 record:

| Field | Type | Rules |
| --- | --- | --- |
| _id | string | UUID default. Seed users keep readable IDs. |
| name | string | Required, trimmed. |
| email | string | Required, trimmed, lowercased. Unique index. Stored only, never serialized. Used for login lookup and duplicate registration checks. |
| credentials | subdocument | Only on registered users; seed users have none and cannot log in. Holds `salt` and `hash`, both hex strings, exactly as `routes/auth.js` creates them today. Never serialized. |
| username | string or null | Default `null` until profile setup. Unique partial index that only applies when a username is set (section 7). |
| bio | string | Default empty string. |
| location | string | Default empty string. |
| imageUrl | string | Default empty string. |
| interests | array of strings | Default empty array. Every value must come from the canonical interest list (section 6). |
| profileComplete | boolean | Default `false`. Set to `true` when profile setup finishes. |

## 5. Event Schema (events)

Field meanings and rules are defined in `docs/event-api-contracts.md`.
The schema is the one in PR #196, with the ID change from section 2:

| Field | Type | Rules |
| --- | --- | --- |
| _id | string | UUID default. Seed events keep readable IDs. |
| title | string | Required, trimmed. |
| description | string | Required, trimmed. |
| date | string | Required. A real calendar date in YYYY-MM-DD form. Dates and times stay strings, as in Sprint 2; they are not stored as Date objects. |
| startTime | string | Required. HH:mm, 24 hour. |
| endTime | string | Required. HH:mm, and after `startTime`. |
| timezone | string | Required. Default `America/New_York`, normalized by the shared time zone helper. |
| location | string | Required, trimmed. |
| category | string | Required. One of the six event categories (section 6). |
| imageUrl | string | Required. Default `/static/images/event-default.svg`, normalized by the shared event fields helper. |
| organizerId | string ref to User | Required. The host. Hosting does not make the organizer an attendee. |
| attendeeIds | array of string refs to User | Default empty array. No duplicates. Attendance is `attendeeIds.length`. |
| capacity | number | Required. Positive integer, default 20. Never below the current attendee count. |
| status | string | `active` or `cancelled`. Default `active`. Cancelled events are kept, excluded from discovery, and reject new RSVPs. |

## 6. Interests, Categories, and Seed Data

- The canonical interest list from #91 stays a shared constant in code:
  Coffee, Running, Art, Movies, Food, Music, Study, Games, Sports,
  Hiking. The values Arts and Gaming are normalized to Art and Games,
  as in Sprint 2.
- The event category list stays a shared constant: Art, Food, Games,
  Music, Social, Sports.
- Both lists are enforced with Mongoose `enum` validation and are the
  same lists the routes already validate against. `GET
  /api/events/categories` keeps serving the category constant.
- Seed data: the fixtures in `back-end/src/data/seeds.js` are the
  source. The seeding task (#164) inserts them into Atlas with their
  existing string IDs. Seed users keep no `credentials`, so they still
  cannot log in. The in-memory store and `resetStore()` remain for the
  existing tests that use them; routes read from MongoDB.

## 7. Connection Request Schema (connectionRequests)

The record matches what `routes/connections.js` creates today:

| Field | Type | Rules |
| --- | --- | --- |
| _id | string | UUID default. |
| senderId | string ref to User | Required. The user who sent the request. |
| recipientId | string ref to User | Required. The user who received it. Sender and recipient are never the same user. |
| status | string | One of `pending`, `accepted`, `declined`, `cancelled`. New requests start as `pending`. |

Pair rules stay enforced in route logic, as in Sprint 2: an accepted
request between a pair means they are connected (a new request returns
409 ALREADY_CONNECTED), and a pending request in either direction
blocks a second one (409 REQUEST_ALREADY_PENDING). Connections are the
accepted requests themselves; there is no separate connections
collection. `GET /api/users/:userId/connections` reads accepted
requests for that user and returns the other users' public shapes.

## 8. Indexes

Indexes exist to support the queries the routes already make:

| Collection | Index | Supports |
| --- | --- | --- |
| users | `email`, unique | Login lookup, duplicate registration rejection. |
| users | `username`, unique, partial (`username` is a string) | Profile lookup by username, without forcing uniqueness on the `null` usernames of users who have not finished setup. |
| users | `interests` | People discovery filtering by interest. |
| events | `status, date` | Active event discovery in date order. |
| events | `status, category, date` | Category filtering in discovery. |
| events | `organizerId` | My Events and host lookups. |
| events | `attendeeIds` | My Events for attendees. |
| connectionRequests | `recipientId, status` | Listing a user's incoming pending requests. |
| connectionRequests | `senderId, status` | Listing sent requests and accepted connections. |

The event indexes are the ones PR #196 already declares.

## 9. Query and Validation Conventions

- All database access goes through the Mongoose models. Routes never
  build raw MongoDB queries, and no route keeps its own copy of the
  data.
- Validation happens in two layers, in this order. Request data is
  validated before it reaches the database, using express-validator as
  the course requires, keeping the existing shared validation helpers
  and error responses. Mongoose schema validation is the backstop, so
  no write path can store a document the schema forbids.
- Lookups by ID use the string ID. A lookup that finds nothing returns
  the existing 404 error shape; routes do not invent new error formats.
- Updates validate the full resulting document, not only the changed
  fields, when a rule involves two fields (for example, event capacity
  versus the attendee count, and end time versus start time).
- The acting user is identified from the request's authorization, never
  from a user ID inside a request body. The JWT conventions themselves
  are defined in #161; this document only fixes that database code
  receives an already identified user ID, the same way Sprint 2 routes
  received it from the Mock-User-Id header.
- Schemas do not add timestamp fields in Sprint 3. The stored document
  shapes stay identical to the Sprint 2 records, so nothing about the
  API responses changes.
- Database credentials and the connection string live only in the
  `.env` file, loaded with dotenv, never in version control
  (`instructions-3-database.md`). The connection itself is set up in
  #162; models never open their own connections.

## 10. What Each Developer Implements

| Task | Deliverable under this architecture |
| --- | --- |
| #165 (Alpartun) | `models/User.js` exactly as section 4. |
| #176 (Elize) | `models/Event.js` as in PR #196, with the section 2 ID change. |
| #182 (Maurice) | `models/ConnectionRequest.js` exactly as section 7. |
| #162 (Alp) | Atlas connection the models import; it defines no data shapes. |
| #164 (Maurice) | Test and seed infrastructure using the section 6 fixtures. |
| #188 (Alp) | Removes the in-memory reads once every route uses the models above. |
| #190 (Alp) | Verifies protected routes against these collections. |

## Definition of Done

- [x] Reviewed `docs/user-profile-data.md`,
  `docs/event-api-contracts.md`, and the existing shared data store.
- [x] Mongoose schemas defined for users, events, and connection
  requests.
- [x] Document relationships, required fields, defaults, indexes, and
  constraints agreed (sections 2, 4, 5, 7, 8).
- [x] ID generation, database references, and serialization to the
  existing API response format agreed (sections 2 and 3).
- [x] Interests, event categories, and seed data management defined
  (section 6).
- [x] Conventions for database queries and validation established
  (section 9).
- [x] The agreed architecture is documented here. It takes effect when
  the team has reviewed this document in the pull request for #160.
- API contracts are preserved in full. The single change, the Event
  model's reference types, is documented in section 2 and does not
  change any API request or response shape.
