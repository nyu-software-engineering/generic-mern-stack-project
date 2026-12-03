# Doin Sprint 3 - MongoDB Database Architecture

Related issue: #160
Based on the shared architecture in #91 and the Sprint 2 contracts in
`docs/user-profile-data.md` and `docs/event-api-contracts.md`.

Sprint 3 moves the shared in-memory store to MongoDB Atlas, integrated
with Mongoose, following the course requirements in
`instructions-3-database.md`. The Sprint 2 field names, ID conventions,
and public response shapes do not change. This document is the agreement
every developer implements against, so the models in #165, #167, #176,
and #182 fit together without conflicting data structures.

## 1. Collections

There are four collections, one per Mongoose model. Each model lives in
its own file in `back-end/src/models/`, the layout PR #196 already uses
for the Event model.

| Collection | Model file | Owner task |
| --- | --- | --- |
| users | `back-end/src/models/User.js` | #165 |
| events | `back-end/src/models/Event.js` | #176 |
| connectionRequests | `back-end/src/models/ConnectionRequest.js` | #182 |
| sessions | `back-end/src/models/Session.js` | #167 |

Interests and event categories are not collections. They are fixed
reference lists that stay in code as shared constants (section 6) and
are enforced by schema enums.

## 2. IDs and References

This is the one convention every model must follow exactly.

- IDs are strings everywhere, as in Sprint 2. Nothing stores a numeric
  ID, and no field uses MongoDB ObjectIds.
- Each schema declares its own string ID:
  `_id: { type: String, default: () => randomUUID() }`.
  New users, events, connection requests, and sessions all get a server
  generated UUID string, which is what the Sprint 2 code already does
  with `randomUUID()`.
- Seed documents keep their readable IDs (`user-alex`, `event-1`), so
  seed data, tests, and examples keep working unchanged.
- References between documents are string fields holding the other
  document's ID, declared with `ref` so Mongoose population works:
  `organizerId`, `attendeeIds`, `senderId`, `recipientId`, `userId`.
- Relationships are always references, never copies. Profile data is
  never duplicated into events or connection requests (the rule from
  #97). The only embedded data is the small data that is always read
  with its owner and never shared: a user's `credentials` subdocument
  and the `interests` string array.

### PR #196 and string references

PR #196 already declares the Event model's `organizerId` and
`attendeeIds` as string references, as the Sprint 2 contracts require:

```js
organizerId: { type: String, ref: "User", required: true }
attendeeIds: [{ type: String, ref: "User" }]
```

That change is complete, so this document introduces no contract
change at all. Everything else in PR #196 (fields, enums, validators,
and indexes) also matches this architecture and is adopted as written.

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
- The serializers preserve the final Sprint 2 functionality from
  PR #195, including the public profile statistics the profile
  responses return. Private account information and internal database
  fields never appear in a response.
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
| username | string or null | Default `null` until profile setup. Unique partial index that only applies when a username is set (section 9). Uniqueness is case insensitive, and any number of users may have no username. |
| bio | string | Default empty string. |
| location | string | Default empty string. |
| imageUrl | string | Default empty string. |
| interests | array of strings | Default empty array. Every value must come from the canonical interest list (section 6). |
| profileComplete | boolean | Default `false`. Set to `true` when profile setup finishes. |

## 5. Event Schema (events)

Field meanings and rules are defined in `docs/event-api-contracts.md`.
The schema is the one in PR #196, whose references already follow
section 2:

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
| status | string | One of `pending`, `accepted`, `declined`, `cancelled`, `disconnected`. New requests start as `pending`. `disconnected` records a connection that was accepted and later disconnected, the behavior implemented in Sprint 2 (PR #195). |
| pairKey | string | Internal, never serialized. The two user IDs in sorted order, joined into one value and set when the record is created. It identifies the pair regardless of who sent the request. |

One active relationship per pair is enforced at the database level,
not only in route logic. A partial unique index on `pairKey` applies
while a record's status is `pending` or `accepted`, so two active
records for the same pair cannot exist, including requests sent in
opposite directions at the same time (the requirement in #182). The
route checks stay as the first layer and keep returning the existing
errors: an accepted request between a pair means they are connected (a
new request returns 409 ALREADY_CONNECTED), and a pending request in
either direction blocks a second one (409 REQUEST_ALREADY_PENDING).
Records with a final status (`declined`, `cancelled`, `disconnected`)
fall outside the partial index, so a pair can connect again later.
Connections are the accepted requests themselves; there is no separate
connections collection. `GET /api/users/:userId/connections` reads
accepted requests for that user and returns the other users' public
shapes.

## 8. Session Schema (sessions)

Sessions are the persistent, revocable login sessions defined by the
authentication conventions in #161 (PR #201). The JWT itself expires
after seven days; the session document is what makes a login revocable
before the token expires.

| Field | Type | Rules |
| --- | --- | --- |
| _id | string | UUID default. |
| userId | string ref to User | Required. The user the session belongs to. Each device signs in with its own session, so one user can hold several sessions at once. |
| createdAt | Date | When the session was created. |
| expiresAt | Date | When the session expires. A TTL index on this field, with `expireAfterSeconds` set to 0, deletes expired sessions automatically. |
| revokedAt | Date or null | Default `null`. Set to the revocation time when the session is revoked. |

The session fields align with the JWT claims in #161 (PR #201).
Signing in on a device replaces that device's session through the
session replacement transaction defined in PR #201, and leaves the
user's sessions on other devices untouched.

Sessions are the one schema that stores real dates and adds timestamp
fields. The TTL index only works on a Date field, and the Sprint 3
rule against added timestamps (section 10) does not apply here,
because expiration is the session's function. The exception changes no
API shape, because session records are never serialized into API
responses. Revoking a session sets its `revokedAt` instead of deleting
the document, so a revoked session stays distinguishable from a
session that never existed, and the record is kept until the TTL
index removes it at `expiresAt`. A session with `revokedAt` set is
refused at the next request.

## 9. Indexes

Indexes exist to support the queries the routes already make:

| Collection | Index | Supports |
| --- | --- | --- |
| users | `email`, unique | Login lookup, duplicate registration rejection. |
| users | `username`, unique, partial (`username` is a string), case insensitive collation | Profile lookup by username, without forcing uniqueness on the `null` usernames of users who have not finished setup. |
| users | `interests` | People discovery filtering by interest. |
| events | `status, date` | Active event discovery in date order. |
| events | `status, category, date` | Category filtering in discovery. |
| events | `organizerId` | My Events and host lookups. |
| events | `attendeeIds` | My Events for attendees. |
| connectionRequests | `recipientId, status` | Listing a user's incoming pending requests. |
| connectionRequests | `senderId, status` | Listing sent requests and accepted connections. |
| connectionRequests | `pairKey`, unique, partial (`status` is `pending` or `accepted`) | One active relationship per pair, in either direction (section 7). |
| sessions | `expiresAt`, TTL with `expireAfterSeconds` 0 | Automatic deletion of expired sessions. |
| sessions | `userId` | Listing and revoking a user's sessions. |

The event indexes are the ones PR #196 already declares.

## 10. Query and Validation Conventions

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
  That convention covers resource lookups. Authentication failures are
  not resource lookups and keep the authentication error responses
  defined in #161.
- Updates validate the full resulting document, not only the changed
  fields, when a rule involves two fields (for example, event capacity
  versus the attendee count, and end time versus start time).
- RSVP changes use one atomic conditional database update that
  verifies, inside the same operation, that the event is active, the
  user is eligible, the user has not already joined, and capacity
  remains available. Two requests racing for the last seat cannot both
  succeed. Schema validation alone cannot prevent overbooking.
- Capacity changes use one atomic conditional database update that
  verifies the requested capacity is at least the current guest count,
  without overwriting attendance. A full event still allows its
  organizer to increase capacity this way.
- The acting user is identified from the request's authorization, never
  from a user ID inside a request body. The JWT conventions themselves
  are defined in #161; this document only fixes that database code
  receives an already identified user ID, the same way Sprint 2 routes
  received it from the Mock-User-Id header.
- Schemas do not add timestamp fields in Sprint 3, with the one
  exception of the Session schema (section 8), whose timestamps are
  its function. The stored document shapes otherwise stay identical to
  the Sprint 2 records, so nothing about the API responses changes.
- Database credentials and the connection string live only in the
  `.env` file, loaded with dotenv, never in version control
  (`instructions-3-database.md`). The connection itself is set up in
  #162; models never open their own connections.

## 11. What Each Developer Implements

| Task | Deliverable under this architecture |
| --- | --- |
| #165 (Alpartun) | `models/User.js` exactly as section 4. |
| #167 (Alpartun) | `models/Session.js` exactly as section 8. |
| #176 (Elize) | `models/Event.js` as in PR #196, whose references already match section 2. |
| #182 (Maurice) | `models/ConnectionRequest.js` exactly as section 7. |
| #162 (Alp) | Atlas connection the models import; it defines no data shapes. |
| #164 (Maurice) | Test and seed infrastructure using the section 6 fixtures. |
| #188 (Alp) | Removes the in-memory reads once every route uses the models above. |
| #190 (Alp) | Verifies protected routes against these collections. |

## Definition of Done

- [x] Reviewed `docs/user-profile-data.md`,
  `docs/event-api-contracts.md`, and the existing shared data store.
- [x] Mongoose schemas defined for users, events, connection
  requests, and sessions.
- [x] Document relationships, required fields, defaults, indexes, and
  constraints agreed (sections 2, 4, 5, 7, 8, 9).
- [x] ID generation, database references, and serialization to the
  existing API response format agreed (sections 2 and 3).
- [x] Interests, event categories, and seed data management defined
  (section 6).
- [x] Conventions for database queries and validation established
  (section 10).
- [x] The agreed architecture is documented here. It takes effect when
  the team has reviewed this document in the pull request for #160.
- API contracts are preserved in full, and no contract change is
  needed. PR #196 already uses the string references section 2
  requires.
