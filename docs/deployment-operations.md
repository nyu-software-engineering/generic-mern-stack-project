
# HobbyHub Deployment Operations

## Production Environment

- Hosting: DigitalOcean Droplet
- Operating system: Ubuntu 24.04
- Public website: http://45.55.89.36
- Repository location: `/home/deploy/hobbyhub`
- Deployment: Docker Compose
- Database: MongoDB Atlas

The frontend and backend run in separate Docker containers. The frontend uses Nginx to serve the React application and proxy API requests to the backend.

## Checking the Deployment

Connect to the Droplet using your authorized SSH account.

Navigate to the repository:

```bash
cd /home/deploy/hobbyhub
```

Check running containers:

```bash
docker compose ps
```

Both `backend` and `frontend` should show an Up status.

## Restart Policies

Both containers use:

```yaml
restart: unless-stopped
```

To inspect a container's restart policy:

```bash
docker inspect --format '{{.HostConfig.RestartPolicy.Name}}' hobbyhub-backend-1
docker inspect --format '{{.HostConfig.RestartPolicy.Name}}' hobbyhub-frontend-1
```

Expected result: `unless-stopped` for both.

Docker is also enabled to start automatically when the server boots.

## Log Rotation

Both containers use Docker's `json-file` logging driver.

Configuration:

- Maximum log file size: 10 MB
- Maximum retained files: 3

Inspect logging configuration:

```bash
docker inspect --format '{{json .HostConfig.LogConfig}}' hobbyhub-backend-1
docker inspect --format '{{json .HostConfig.LogConfig}}' hobbyhub-frontend-1
```

View recent logs:

```bash
docker compose logs --tail=50 backend
docker compose logs --tail=50 frontend
```

## DigitalOcean Monitoring

The production Droplet is monitored using DigitalOcean. The high-CPU alert is managed through the DigitalOcean dashboard. Team administrators should verify the configured threshold, evaluation period, notification recipient, and alert status. Monitoring settings are managed outside the Git repository.

## Smoke Tests

The smoke-test script checks frontend routing, backend health, the Hobbies API, and authentication requirements.

From the repository root on the Droplet:

```bash
bash scripts/smoke-test.sh http://127.0.0.1:8080
```

Expected result:

```text
All smoke tests passed!
```

The manual verification checklist is available at:

`docs/smoke-test-checklist.md`

## Verification Results

The following checks were completed successfully on the DigitalOcean Droplet:

- Backend and frontend containers running.
- Both containers configured with `unless-stopped`.
- Both containers using `json-file` logging with 10 MB and three-file limits.
- Backend `/api/health` endpoint returned `{"status":"ok"}`.
- All seven automated deployment smoke tests passed.

These checks verify the running configuration. A full server reboot and forced log-rotation test were not performed.

## CI/CD

GitHub Actions includes workflows for backend tests and frontend lint/build checks. Continuous deployment should be verified separately by confirming that a merge to `master` automatically updates the running production application.

## Security and Maintenance

Database credentials and JWT secrets are stored in private `.env` files and must never be committed to Git. The backend uses MongoDB Atlas, and the Docker `uploads` volume provides persistent storage for profile pictures. Coordinate production container restarts, server reboots, database seeding, and deployment changes with the team before executing them.
