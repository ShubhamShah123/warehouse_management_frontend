# Warehouse Management System – Frontend

A React and TypeScript frontend for the Warehouse Management System. The application provides a user interface for warehouse operations, inventory management, pallet handling, occupancy monitoring, and role-based access.

The frontend communicates with a Django REST Framework backend through REST APIs and provides separate interfaces for administrators, auditors, and technicians.

## Features

- **Authentication:** User login and authentication through the backend API.
- **Role-Based Interfaces:** Dedicated dashboards for administrators, auditors, and technicians.
- **Warehouse Management:** Interface for viewing warehouse locations and occupancy information.
- **Pallet Operations:** User interface for warehouse pallet loading and unloading.
- **Inventory Management:** Access to product and inventory information.
- **Occupancy Monitoring:** Interface for viewing warehouse storage availability and occupancy.
- **Shuttle Management:** Interface for viewing shuttle-related information and status.
- **User Profile:** User profile and account information.
- **API Integration:** Centralized API and authentication services for backend communication.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend Framework | React |
| Programming Language | TypeScript |
| Build Tool | Vite |
| Styling | CSS Modules and CSS |
| API Communication | REST API |
| Backend | Django REST Framework |
| End-to-End Testing | Playwright |
| Browser Testing | Chromium |
| Deployment Platform | Vercel |
| Version Control | Git and GitHub |

## Application Architecture

The frontend is organized into three main areas:

### 1. Pages

The `src/pages/` directory contains the application's primary screens. CSS Modules are used for page-specific styling to help keep component styles organized.

| File | Responsibility |
|---|---|
| `Home.tsx` | Main application landing page |
| `Login.tsx` | User authentication interface |
| `Admin.tsx` | Administrator dashboard |
| `Auditor.tsx` | Auditor dashboard |
| `Technician.tsx` | Technician dashboard |
| `UserProfile.tsx` | User profile interface |

### 2. Services

The `src/services/` directory contains logic for communicating with the backend.

- `api.ts`: Centralized API communication.
- `auth.ts`: Authentication-related functionality.

## Backend Integration

The frontend communicates with the Django REST Framework backend using HTTP requests.

The backend provides APIs for:

- User authentication and account management.
- Warehouse location and occupancy information.
- Pallet loading and unloading.
- Product and inventory information.
- Stock operation history.
- Shuttle information and status.

The API communication logic is maintained in `src/services/api.ts`, while authentication-related operations are maintained in `src/services/auth.ts`.

## Demo Accounts

The hosted application provides the following demo accounts:

| Role | Username |
|---|---|
| Admin | `demo_admin` |
| Technician | `demo_technician` |
| Auditor | `demo_auditor` |

**Note:** Demo passwords are not published in this repository.

## Installation and Setup

### Prerequisites

- Node.js (version 26.13.0 used during development).
- npm.
- Git.
- Python and the required backend dependencies.
- Access to the AeonScan backend API.

### 1. Clone the Repository

```bash
git clone https://github.com/ShubhamShah123/warehouse_management_frontend.git
cd warehouse_management_frontend
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Backend API Connection

Configure the frontend API base URL to point to the running Django backend.

The API communication configuration is maintained in `src/services/api.ts`. Check this file for the environment variable or configuration used by the application.

For local development, the backend is expected to be available at:

```text
http://127.0.0.1:8000/
```

If the frontend uses environment variables, create a `.env` file in the frontend root and configure the API URL using the variable expected by `api.ts`.


### 4. Start the Development Server

```bash
npm run dev
```

Vite will start the development server. Open the local URL displayed in the terminal, typically:

```text
http://localhost:5173/
```

## Available Scripts

The following commands are used during development and testing:

| Command | Purpose |
|---|---|
| `npm install` | Install project dependencies |
| `npm run dev` | Start the Vite development server |
| `npm test` | Run Playwright end-to-end tests |

## End-to-End Testing

The frontend uses **Playwright** for end-to-end (E2E) browser testing. Tests are stored in the `tests/` directory and run against the application using Chromium.

### Testing Dependencies

- `@playwright/test` – Playwright test runner and browser automation.
- Chromium – Browser used for E2E tests.

### Playwright Configuration

The project configuration is defined in `playwright.config.ts` and the test configuration includes:

| Setting | Configuration |
|---|---|
| Playwright Version | 1.65.1 |
| Browser | Chromium |
| Execution Mode | Sequential |
| Workers | 1 |
| Retries | 0 |
| JSON Reporter | `test-results/test-results.json` |
| HTML Reporter | Enabled |
| Web Server | Not configured |

*The Playwright configuration does not start the frontend or backend automatically. Both servers must be running before executing the tests.*

### Running E2E Tests Locally

**1. Install project dependencies**

```bash
npm install
```

**2. Install the Playwright Chromium browser**

```bash
npx playwright install chromium
```

**3. Start the Django backend**

From the backend project directory, start the API server:

```bash
python manage.py runserver
```

The backend should be accessible at:

```text
http://127.0.0.1:8000/
```

**4. Start the frontend**

In a separate terminal, from the frontend project directory:

```bash
npm run dev
```

**5. Run the tests**

Once both the frontend and backend are running:

```bash
npm test
```
### Test Coverage

The Playwright suite covers the following application workflows:

- **Authentication:** Admin login with valid credentials and rejection of incorrect usernames or passwords.
- **Role-Based Access Control:** Auditor dashboard access and denial of access to administrator and technician dashboards.
- **Warehouse Operations:** Loading a pallet into a free storage location and unloading a storage location.
- **Concurrency Handling:** Simultaneous loading attempts by two technicians targeting the same storage location.

### Playwright Test Results

<em>Test execution date: December 1, 2026</em>

| Metric | Result |
|---|---:|
| Total Tests | 7 |
| Passed | 6 |
| Failed | 1 |
| Skipped | 0 |
| Success Rate | 85.7% |
| Approximate Suite Duration | 53.6 seconds |

#### Individual Test Results

| Test Case | Result | Duration |
|---|---|---:|
| Admin can login with valid credentials | Passed | 5.8 s |
| Login rejects incorrect username or password | Passed | 2.6 s |
| Auditor can access auditor dashboard | Passed | 2.7 s |
| Auditor cannot access admin or technician dashboards | Passed | 3.6 s |
| Technician can load a free pallet | Passed | 18.8 s |
| Technician unloading a storage location | Passed | 11.9 s |
| Race condition between two technicians loading in the same storage space | Failed | 6.4 s |

#### Concurrency Test – Observed Failure

The concurrency test checks whether two technicians attempting to load pallets into the same storage location simultaneously are handled correctly.

**Expected behavior:**

- The first request should succeed with HTTP `200`.
- The second request should be rejected with HTTP `409 Conflict`, indicating that the destination is no longer available.

**Actual behavior:**

- The first request succeeded with HTTP `200`.
- The second request returned HTTP `500 Internal Server Error` instead of the expected `409 Conflict`.

The failure was associated with a SQLite database locking error (`OperationalError: database is locked`) during concurrent operations.

SQLite does not provide the same row-level locking behavior as PostgreSQL or MySQL. Consequently, concurrent writes can cause database-locking conflicts. The failure suggests that the shuttle reservation operation may encounter a database lock before the destination conflict check can return the expected response.

### Test Reports and Artifacts

Playwright generates reports and supporting artifacts after test execution.

| Artifact | Location / Description |
|---|---|
| JSON Report | `test-results/test-results.json` |
| Failure Traces and Screenshots | Stored under the relevant test-results output directory |

*The JSON report records the test execution results, including passed, failed, and skipped tests. Failure artifacts help with debugging unsuccessful test cases.*

## Deployment

The frontend repository includes a `vercel.json` configuration file for Vercel deployment. General deployment steps:

1. Import the frontend GitHub repository into Vercel.
2. Configure the required frontend environment variables, including the backend API URL.
3. Use the appropriate build command:

   ```bash
   npm run build
   ```

4. Set the output directory to:

   ```text
   dist
   ```

5. Deploy the application.

### Hosted Application

**Frontend:**  
https://warehouse-management-frontend-xi.vercel.app/

**Backend API:**  
https://warehousemanagementapi-production.up.railway.app/

## Project Documentation

- [Design Document (DESIGN.md)](DESIGN.md) – Architecture, database relationships, workflows, permissions, design decisions, and limitations.
- [AI Usage Disclosure (AI_USAGE.md)](AI_USAGE.md) – AI tools used, tasks supported, verification steps, and developer responsibilities.
- [Backend Repository](https://github.com/ShubhamShah123/warehouse_management_api) - Repository containing the description and details of the backend.

## Related Repository

The backend is maintained separately and uses Django REST Framework. It is responsible for database operations, business logic, authentication, authorization, and warehouse data management.

---

