# Production Readiness and Smoke Tests

Related to #279

## Readiness

- GET /api/health checks whether the application is running.
- GET /api/ready checks whether MongoDB is available.
- Returns 503 if MongoDB is unavailable.
- Database checks use a 1500ms timeout.

## Local Test Results

- Backend: 679 passed, 2 failed.
- Integration: 188 passed, 0 failed.
- All readiness tests passed.

The two backend failures were related to local macOS
network binding. Linux verification is pending.

## Manual Production Smoke Tests

- [ ] Application loads over HTTPS.
- [ ] Health and readiness endpoints respond correctly.
- [ ] Login works.
- [ ] Browse and create events.
- [ ] Join and leave events.
- [ ] Send and accept connection requests.
- [ ] Data persists after refreshing.
- [ ] Cancel test events and clean up test data.
- [ ] Logout works.

## Release Verification

- Deployment URL: Pending
- Tested revision: Pending
- Date: Pending
- Tester: Pending
- Results: Pending

Production testing will be completed after deployment
using approved test accounts.