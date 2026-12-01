# Warehouse Management System – Design Document

## 1. Project Overview

The Warehouse Management System (WMS) is a web-based application designed to manage warehouse inventory, pallet movement, storage occupancy, and shuttle status.

The warehouse is represented as a 5 × 5 grid with locations A1–E5. A1 is designated as a transfer point, while the remaining 24 locations are used for pallet storage. Each storage location can contain a maximum of one pallet at a time.

The application supports three user roles:

- **ADMIN:** Manages users and has access to warehouse monitoring and historical information.
- **AUDITOR:** Views warehouse occupancy, inventory, shuttle information, and historical records.
- **TECHNICIAN:** Performs pallet loading and unloading operations and monitors current warehouse information.

The primary objective is to provide a straightforward interface for warehouse operations while maintaining data consistency, role-based access, and an operational history of inventory movements.

## 2. Technology Stack

### Frontend
- React
- TypeScript
- Vite
- React Router
- Playwright for end-to-end testing

### Backend
- Python
- Django
- Django REST Framework
- Django REST Framework Simple JWT for authentication

### Database
- SQLite for local development and evaluation.
- PostgreSQL for the hosted deployment.

### Architecture

The application follows a frontend-backend architecture.

1. The React frontend provides the user interface for authentication, warehouse monitoring, inventory management, and pallet operations.
2. The Django REST Framework backend exposes REST API endpoints for authentication, user management, warehouse information, and inventory operations.
3. The backend validates requests, enforces permissions, performs database operations, and returns JSON responses.
4. The database stores user accounts, warehouse locations, products, pallets, stock operations, shuttle information, and occupancy history.

The frontend communicates with the backend through HTTP requests. JWT access tokens are used to authenticate protected API requests. The dashboard periodically requests updated information from the backend. The frontend polling interval is five seconds.

## 3. Database Design and Relationships

The database is organized around the following primary entities.

### 3.1 User

The custom User model extends Django's `AbstractBaseUser`.

Important fields include:

- `username`: Unique username used for authentication.
- `password`: Hashed form of the password used for authentication.
- `first_name` and `last_name`: User details.
- `role`: ADMIN, AUDITOR, or TECHNICIAN.
- `password_changed_by_admin`: Indicates that an administrator has changed the user's password.
- `is_active`: Determines whether the account is active.

### 3.2 WarehouseLocation

Represents an individual position in the warehouse grid.

Important fields:

- `code`: Unique location identifier, such as A1 or B3.
- `row` and `column`: Grid coordinates.
- `location_type`: STORAGE or TRANSFER.

*A database uniqueness constraint prevents two locations from sharing the same grid coordinates.*

### 3.3 Product

Stores product information.

Important fields:

- `product_name`
- `barcode`
- `unit_price`

### 3.4 Pallet

Represents a pallet and its current inventory information.

Important fields:

- `pallet_number`: Unique pallet identifier.
- `product`: Associated product.
- `quantity`: Current quantity of the product.
- `capacity`: Maximum quantity supported by the pallet.
- `current_location`: Current warehouse location, if occupied.
- `created_at` and `updated_at`: Timestamps.

A pallet can be unassigned to a location or assigned to one current location.

A conditional unique constraint on `current_location` prevents multiple pallets from occupying the same non-null location.

### 3.5 StockOperation

Maintains the operational history of pallet movements.

Each record contains:

- `operation_type`: LOAD or UNLOAD.
- `pallet`: Pallet involved in the operation.
- `location`: Location involved in the operation.
- `product_name`, `barcode`, and `quantity`: Snapshots of the inventory information at the time of the operation.
- `performed_by`: User who performed the operation.
- `performed_at`: Operation timestamp.

These records provide an audit history and allow the application to reconstruct pallet occupancy at a historical date.

### 3.6 Shuttle

Stores shuttle information displayed by the application.

Important fields:

- `shuttle_number`
- `status`: IDLE, BUSY, or MAINTENANCE.
- `battery_percentage`
- `updated_at`

During a loading or unloading operation, the interface displays textual status information indicating that the shuttle is operating. There is physical integration or the animation of the shuttle travelling to the storage location.

A database constraint ensures that the battery percentage does not exceed 100.

### 3.7 OccupancyHistory

Stores daily warehouse occupancy summaries.

Important fields:

- `history_date`
- `occupied_count`
- `free_count`
- `source`: SAMPLE or ACTUAL.
- `created_at`

The model enforces the following conditions:

- Occupied locations cannot exceed 24.
- Free locations cannot exceed 24.
- Occupied and free counts must add up to 24.
- Only one summary record is maintained per date.

The `SAMPLE` and `ACTUAL` source values distinguish the origin of occupancy-history records. Sample history is also backed by operational records.

### 3.8 Entity Relationships

The primary relationships are:

- One Product can be associated with multiple Pallets.
- One WarehouseLocation can be associated with multiple Pallets over time, although only one pallet can occupy it at a time.
- One Pallet can have multiple StockOperation records.
- One WarehouseLocation can have multiple StockOperation records.
- One User can perform multiple StockOperation records.
- Shuttle and OccupancyHistory are maintained as independent entities.

The StockOperation model preserves the history of inventory movements, while the Pallet model represents the current inventory state.

The Shuttle model is not directly associated with individual pallets or stock-operation records.

![Warehouse Management System ERD](warehouse_management_ERD.png)

## 4. Authentication and Authorization

The application uses JWT-based authentication.

### 4.1 Authentication Workflow

1. A user submits their username and password through the login endpoint.
2. The backend validates the credentials using the login serializer and Django authentication.
3. If authentication succeeds, the backend generates an access token and refresh token.
4. The response includes the user's profile information and role.
5. The frontend uses the access token for authenticated API requests.
6. The refresh endpoint can be used to obtain a new access token.

Deactivated accounts cannot authenticate successfully. The profile endpoint also checks whether the authenticated account is active.

### 4.2 Role-Based Access

| Feature | ADMIN | AUDITOR | TECHNICIAN |
|---|---|---|---|
| View dashboard | Yes | Yes | Yes |
| View current warehouse locations | Yes | Yes | Yes |
| View historical dashboard data | Yes | Yes | No |
| View historical location details | Yes | Yes | No |
| View pallet information | Yes | Yes | Yes |
| View shuttle information | Yes | Yes | Yes |
| View available pallets and products | Yes | No | Yes |
| Load pallets | Yes | No | Yes |
| Unload pallets | Yes | No | Yes |
| Manage users | Yes | No | No |

User-management endpoints use a custom `IsAdminUser` permission that verifies the authenticated user's role.

Warehouse endpoints use authentication checks and, where required, additional role checks inside the views.

### 4.3 User Management

Administrators can:

- View non-admin user accounts.
- Create new users.
- Retrieve individual user details.
- Update user information and roles.
- Activate or deactivate accounts.
- Change user passwords.

User creation applies Django password validation and stores passwords using Django's hashing mechanism.

When an administrator changes a user's password, the backend sets the `password_changed_by_admin` flag. The frontend can acknowledge the change through the password-change acknowledgement endpoint.

## 5. Main Application Workflows

### 5.1 Dashboard and Occupancy Monitoring

The dashboard provides an overview of warehouse occupancy.

It displays:

- Total storage locations.
- Occupied locations.
- Free locations.
- Occupancy percentage.
- Occupied-versus-free visualization.
- Historical occupancy trends.
- Shuttle information.

The frontend polls the backend every five seconds to refresh operational information.

The occupied-versus-free chart provides a visual summary of current warehouse utilization.

The historical occupancy chart presents occupancy trends over time, allowing users to understand how warehouse utilization changes across the selected period.

### 5.2 Loading a Pallet

Loading is restricted to ADMIN and TECHNICIAN users.

The workflow is:

1. The user selects an available pallet.
2. The user selects a product and an available storage location.
3. The frontend submits the pallet, product, quantity, and destination information.
4. The backend validates the request and reserves an available shuttle.
5. Inside a database transaction, the backend verifies the destination and pallet.
6. The backend checks that the destination is a storage location and is not occupied.
7. The selected product information is validated against the database.
8. The requested quantity is checked against the pallet capacity.
9. The pallet's product, quantity, and current location are updated.
10. A LOAD record is created in StockOperation.
11. The daily OccupancyHistory record is updated.
12. The shuttle is released after the operation.

The frontend displays the operation status to the user.

### 5.3 Unloading a Pallet

Unloading is restricted to ADMIN and TECHNICIAN users.

The workflow is:

1. The user selects an occupied storage location.
2. The frontend submits the location identifier and location code.
3. The backend reserves an available shuttle.
4. The backend validates the location and verifies that it is a storage location.
5. The backend finds the pallet currently assigned to that location.
6. The backend records an UNLOAD operation.
7. The pallet's current location, product, and quantity are cleared.
8. The daily occupancy summary is updated.
9. The shuttle is released.

The location becomes available for another pallet.

### 5.4 Historical Occupancy

Historical occupancy information is maintained using OccupancyHistory.

After a successful load or unload operation, the backend recalculates the current occupancy and updates the record for the current date.

The daily record is updated using an upsert operation, so multiple operations on the same day update the same daily summary instead of creating duplicate date records.

Historical location and pallet information can also be reconstructed from StockOperation records by considering the latest operation for each pallet up to the requested date.

This allows the application to distinguish between current inventory state and historical inventory state.

## 6. Validation and Data Integrity

Validation is implemented at both the API and database levels.

### 6.1 User Validation

- Usernames must be unique.
- Usernames are required.
- Passwords are hashed before storage.
- User creation applies Django password validation.
- Deactivated accounts are not permitted to authenticate.
- User-management endpoints are restricted to administrators.

### 6.2 Warehouse Validation

- Warehouse location codes must be unique.
- Grid coordinates must be unique.
- Only STORAGE locations can be used for pallet storage.
- The transfer location cannot be used as a normal storage destination.
- A pallet must be available before loading.
- A storage location must be free before loading.
- Only occupied locations can be unloaded.

### 6.3 Inventory Validation

- Pallet numbers must be unique.
- Product barcodes must be unique.
- Quantity must be a positive integer.
- Boolean values are rejected as quantities.
- Quantity cannot exceed pallet capacity.
- Product identifiers and supplied product details must match database records.
- A pallet must have valid product information and a positive quantity before unloading.

### 6.4 Database Constraints

Database constraints provide additional protection against invalid states:

- Unique warehouse coordinates.
- Unique location codes.
- Unique pallet numbers.
- Conditional uniqueness of non-null pallet locations.
- Unique product barcodes.
- Shuttle battery percentage cannot exceed 100.
- Occupancy counts cannot exceed warehouse capacity.
- Occupied and free counts must total 24.

Foreign-key deletion behavior also protects operational records. Product, pallet, location, and user records referenced by stock operations use PROTECT where applicable, helping preserve the operational history.

## 7. Failure Handling

The backend returns appropriate HTTP responses for common failure conditions.

| Condition | Expected response |
|---|---|
| Invalid login credentials | 401 Unauthorized |
| Deactivated account | 401 Unauthorized |
| Missing or invalid authentication | Authentication error |
| Insufficient role permissions | 403 Forbidden |
| Missing pallet, product, or location | 404 Not Found |
| Invalid quantity or request data | 400 Bad Request |
| Attempt to load into an occupied location | 409 Conflict |
| Attempt to unload an empty location | 409 Conflict |
| Database integrity conflict | 409 Conflict |
| Historical data unavailable | 404 Not Found |

Database transactions are used for loading and unloading operations to keep related inventory and stock-operation changes together.

Shuttle reservation and release are handled separately using database transactions.

The application also uses database constraints to protect important inventory relationships.

## 8. Concurrency Considerations and Limitations

A key concurrency scenario is two technicians attempting to load different pallets into the same storage location at approximately the same time.

The implementation uses database transactions, `select_for_update()`, and a conditional unique constraint on pallet current locations to help prevent conflicting updates.

However, the local evaluation database is SQLite. SQLite does not provide the same row-level locking behavior as PostgreSQL, and Django's `select_for_update()` does not provide effective row-level locking on SQLite.

During concurrent loading tests, one request completed successfully while the other returned an HTTP 500 error caused by a SQLite database-locking error, rather than the expected HTTP 409 conflict.

This is a known limitation of the current SQLite evaluation setup. The database constraint remains an additional integrity safeguard, but the application does not yet provide complete, consistent conflict handling for this concurrent scenario.

A production-oriented improvement would be to use PostgreSQL or another database with appropriate row-level locking, and explicitly handle transient database-locking errors. The concurrency workflow should then be tested again against that database.

## 9. Design Decisions and Trade-offs

### 9.1 Custom User Model

A custom user model was selected to support the application's three explicit roles and additional account fields without relying on Django's default username/profile structure.

### 9.2 Stock Operation History

Instead of storing only the current pallet state, the application maintains separate stock-operation records for historical reconstruction of pallet locations.

### 9.3 Occupancy Summary

OccupancyHistory stores daily aggregate information rather than calculating every historical dashboard chart point from scratch.This simplifies historical dashboard queries and provides a direct source for daily occupancy trends.

### 9.4 Database Choice

SQLite was selected for local development and evaluation because it is simple to configure and does not require a separate database server.

PostgreSQL is used for the hosted deployment. It provides stronger concurrency capabilities and is more suitable for multi-user operational workloads.

### 9.5 Shuttle Representation

The project represents shuttle status through application-level records and status messages.

### 9.6 API Implementation

Warehouse endpoints are implemented using Django REST Framework APIViews. Request validation and response construction are handled directly in the views and account serializers rather than introducing a separate warehouse serializer layer.

This keeps the current API implementation straightforward, although a larger application could benefit from separating validation, business logic, and response serialization.

## 10. Deferred Work and Potential Improvements

The following items are outside the current implementation or are candidates for future improvement:

- Integrate with physical shuttle hardware and real-time telemetry.
- Implement robust concurrency handling and repeat testing against PostgreSQL.
- Add automated retry and recovery handling for transient database-locking errors.
- Introduce a dedicated service layer to separate warehouse business logic from API views.
- Expand automated testing for invalid inventory operations and database edge cases.
- Make Pallet load multiple items instead of the single product.
## 11. Historical Chart Interpretation

The historical occupancy chart represents how warehouse utilization changes over time.

It displays daily occupied and free storage-location counts, allowing users to identify changes in warehouse usage.

The occupied count indicates how many of the 24 storage locations contain pallets, while the free count indicates how many remain available.

![Occupied vs Free Pie Chart](occupied_vs_free_pie_chart.png)

The chart is based on daily records maintained in OccupancyHistory. Successful load and unload operations update the current day's summary.

Historical occupancy data is therefore an aggregate operational record, not a continuous second-by-second measurement of warehouse activity.

![Historical Line Chart](historical_line_chart.png)


## 12. Summary

The Warehouse Management System provides role-based access to warehouse monitoring, inventory management, pallet loading and unloading, shuttle status, and historical occupancy information.

Its design uses relational database constraints, transactional inventory operations, JWT authentication, and stock-operation history to maintain a consistent representation of warehouse activity.

The current implementation meets the core application requirements, with SQLite concurrency handling and physical shuttle integration identified as areas for future improvement.