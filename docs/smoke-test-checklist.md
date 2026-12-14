# HobbyHub Deployment Smoke-Test Checklist

## Automated checks

From the repository root run:

```bash
bash scripts/smoke-test.sh http://localhost:8080
```

For a live deployment, replace the URL with HobbyHub's public address.

Expected result: All smoke tests passed!

## Manual checks

- [ ] Homepage loads without errors.
- [ ] Users can register and log in.
- [ ] Refreshing /discover and /chat does not cause a 404.
- [ ] Discover displays hobbies and events from MongoDB.
- [ ] Profile information loads for the logged-in user.
- [ ] Profile edits persist after refreshing.
- [ ] Profile pictures display correctly after refreshing.
- [ ] Chat conversations load for authorized users.
- [ ] New Chat messages persist after refreshing.
- [ ] Feed and Following pages load correctly.
- [ ] Map displays available event information.
- [ ] Logging out prevents access to protected pages.
- [ ] The application works on a mobile browser.

## Docker checks

- [ ] Both frontend and backend containers are running.
- [ ] The frontend can communicate with the backend.
- [ ] Uploaded profile pictures survive container recreation.
- [ ] Containers restart according to the configured policies.
- [ ] Container logs can be inspected.

## CI/CD checks

- [ ] GitHub Actions runs tests for new pull requests.
- [ ] GitHub Actions builds the frontend successfully.
- [ ] Merging an approved change to master triggers deployment.
- [ ] Smoke tests pass after deployment.

## Notes

Use test accounts for actions that create or modify data.

Coordinate container restarts and deployment testing with the team.
Do not restart production containers or modify production data without
checking with the team first.
