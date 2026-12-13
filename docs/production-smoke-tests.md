# Production Readiness and Smoke Tests

Related to #279

## Readiness

- `GET /api/health` checks whether the application is running.
- `GET /api/ready` checks whether MongoDB is available.
- Returns HTTP 503 if MongoDB is unavailable.
- Database requests use `AbortSignal.timeout(1500)`.

## Production Test Setup

- Use two separate approved test accounts: Account A and Account B.
- Use separate browser sessions over HTTPS.
- Record the result of each test.
- Do not use real user accounts or modify existing user data.

## Production Smoke Tests

| Test | Expected Result | Result |
|---|---|---|
| Open application | Application loads over HTTPS | Pending |
| Health endpoint | HTTP 200, status ok | Pending |
| Readiness endpoint | HTTP 200, status ready | Pending |
| Login | Both accounts log in successfully | Pending |
| Create event | Account A creates a test event | Pending |
| Discover event | Account B finds the event | Pending |
| RSVP | Account B joins the event | Pending |
| Refresh | RSVP persists for both accounts | Pending |
| Edit event | Account B sees Account A's updated event after refreshing | Pending |
| Connection request | Account A sends a request to Account B | Pending |
| Accept connection | Account B accepts the request | Pending |
| Connection persistence | Connection remains visible after both accounts refresh | Pending |
| Leave event | Account B leaves and RSVP removal persists | Pending |
| Cancel event | Account A cancels the event and it disappears from discovery | Pending |
| Cleanup | Remove test connections and clean up test data using approved procedures | Pending |
| Logout | Both accounts log out successfully | Pending |

## Release Verification

- Deployment URL: Pending
- Full deployed commit SHA: Pending
- Date: Pending
- Tester: Pending
- Overall result: Pending
- Issues encountered: Pending

Production verification must be completed after deployment. Any failed tests must be documented and communicated to the team.