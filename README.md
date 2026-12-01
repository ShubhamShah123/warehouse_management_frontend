# Warehouse Management System – Frontend

A React and TypeScript frontend for the Warehouse Management System. The application provides a user interface for warehouse operations, inventory management, pallet handling, occupancy monitoring, and role-based access.

The frontend communicates with a Django REST Framework backend through REST APIs and provides separate interfaces for administrators, auditors, and technicians.

## Features

- **Authentication:** User login and authentication through the backend API.
- **Role-Based Interfaces:** Dedicated dashboards for administrators, auditors, and technicians.
- **Warehouse Management:** Interface for viewing warehouse locations and occupancy information.
- **Pallet Operations:** User interface for warehouse pallet-related operations.
- **Inventory Management:** Access to product and inventory information.
- **Occupancy Monitoring:** Interface for viewing warehouse storage availability and occupancy.
- **Shuttle Management:** Interface for viewing shuttle-related information.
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
| Deployment Configuration | Vercel |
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

## Installation and Setup

### Prerequisites

- Node.js (LTS version recommended) (26.13.0).
- npm.
- Git.
- Access to the AeonScan backend API.

### 1. Clone the Repository

```bash
git clone <YOUR_FRONTEND_REPOSITORY_URL>
cd <YOUR_FRONTEND_REPOSITORY_DIRECTORY>
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Backend API Connection

Configure the frontend API base URL to point to the running Django backend.

Check `src/services/api.ts` for the environment variable or configuration used by the application.

For local development, the backend is expected to be available at:

```text
http://127.0.0.1:8000/
```

If the frontend uses environment variables, create a `.env` file in the frontend root and configure the API URL using the variable expected by `api.ts`.

Do not commit environment files containing secrets or private configuration.

### 4. Start the Development Server

```bash
npm run dev
```

Vite will start the development server. Open the local URL displayed in the terminal, typically:

```text
http://localhost:5173/
```

## Available Scripts

The following scripts are defined through the project's `package.json`:

| Command | Purpose |
|---|---|
| `npm install` | Install project dependencies |
| `npm run dev` | Start the Vite development server |
| `npm start` |


## Deployment

The frontend repository includes a `vercel.json` configuration file for Vercel deployment.

General deployment steps:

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


## Related Repository

The backend is maintained separately and uses Django REST Framework, which is responsible for database operations, business logic, authentication, authorization, and warehouse data management.

[Backend Repository Link](https://github.com/ShubhamShah123/warehouse_management_api)

---
