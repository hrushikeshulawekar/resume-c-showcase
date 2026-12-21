# Resume ATS Checker: CI/CD with GitHub Actions, Trivy and Kubernetes

A Node.js/Express app that scores a resume (PDF, DOCX or TXT) for ATS friendliness, containerized with Docker and deployed to Kubernetes (Minikube) through a GitHub Actions pipeline.

## Pipeline

```mermaid
flowchart LR
  A[Push to main] --> B[Build image]
  B --> C{Trivy scan}
  C -- fixable HIGH/CRITICAL --> X[Pipeline fails]
  C -- pass --> D[Push to Docker Hub]
  D --> E[Deploy via self-hosted runner]
  E --> F[Minikube]
```

- Images are tagged with the commit SHA and `latest`
- Trivy blocks the push and deployment on fixable HIGH or CRITICAL vulnerabilities
- Rolling updates, with automatic rollback if the rollout fails
- Readiness and liveness probes on `/health`
- HPA: 2 to 3 pods at 50% CPU
- Multi-stage Alpine image running as a non-root user

## Tech stack

Node.js, Express, Docker, Kubernetes, GitHub Actions, Trivy, Docker Hub

## Project structure

```
src/        Express app, routes and scoring services
public/     Web UI
k8s/        Namespace, Deployment, Service, HPA
Dockerfile  Multi-stage build
```

## Run locally

```bash
npm ci
npm start          # http://localhost:3000
```

With Docker:

```bash
docker build -t resume-ats-checker .
docker run -p 3000:3000 resume-ats-checker
```

## Deploy with the pipeline

1. Start Minikube and enable metrics: `minikube addons enable metrics-server`
2. Register a [self-hosted runner](https://docs.github.com/en/actions/hosting-your-own-runners) on the same machine.
3. Add the repository secrets `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN`.
4. Put the workflow in `.github/workflows/cicd.yml`, and set your image name there and in `k8s/deployment.yaml`.
5. Push to `main`.

Open the app:

```bash
minikube service node-service -n my-flask-app --url
```

## API

| Method | Path | Description |
|---|---|---|
| POST | `/api/analyze` | Multipart field `resume`, max 5 MB |
| GET | `/health` | Health check |

## Scoring

Rule-based, with no external API calls.

| Category | Points |
|---|---|
| Contact info | 10 |
| Resume sections | 20 |
| ATS formatting | 20 |
| Keyword relevance | 20 |
| Achievements and impact | 15 |
| Readability and style | 15 |

Scanned (image-only) PDFs are not supported, as there is no OCR.
