# RentEase – Project Documentation

## Project Overview
RentEase is a property management platform designed for Tenants, Owners, Staff, and Admins.

## Technology Stack
- Frontend: React, Vite, Tailwind CSS
- Backend: Node.js, Express.js
- Database: MongoDB Atlas
- Authentication: JWT
- Password Security: bcryptjs

## User Roles
- Tenant
- Owner
- Staff
- Admin

## Day 2 – Authentication System

### 1. Register User
- Method: POST
- Endpoint: /api/auth/register
- Access: Public
- Required fields: name, email, password
- New users receive the Tenant role by default.
- Passwords are hashed before saving.

### 2. Login User
- Method: POST
- Endpoint: /api/auth/login
- Access: Public
- Required fields: email, password
- Returns a JWT token after successful authentication.

### 3. Get User Profile
- Method: GET
- Endpoint: /api/users/profile
- Access: Authenticated users
- Requires: Bearer Token
- Returns the logged-in user's profile.

### 4. Admin Route
- Method: GET
- Endpoint: /api/users/admin
- Access: Admin only
- Requires: Bearer Token
- Other roles receive 403 Access denied.

## Day 3 – Property Management System

### Property Model
Fields:
- title
- description
- address
- city
- propertyType
- totalUnits
- owner (User reference)
- timestamps

Property types:
- Apartment
- House
- Villa
- Commercial

### 1. Create Property
- Method: POST
- Endpoint: /api/properties
- Access: Owner and Admin
- Requires: Bearer Token
- Required fields: title, description, address, city, propertyType, totalUnits
- The owner is assigned from the authenticated user.

### 2. Get All Properties
- Method: GET
- Endpoint: /api/properties
- Access: Authenticated users
- Admin can view all properties.
- Owners can view their own properties.

### 3. Get Property by ID
- Method: GET
- Endpoint: /api/properties/:id
- Access: Authenticated users
- Admin can view any property.
- Owners can view their own properties.
- Invalid IDs return 400 Invalid property ID.

### 4. Update Property
- Method: PUT
- Endpoint: /api/properties/:id
- Access: Property owner or Admin
- Only permitted property fields can be updated.
- Unauthorized owners receive 403 Access denied.

### 5. Delete Property
- Method: DELETE
- Endpoint: /api/properties/:id
- Access: Property owner or Admin
- Unauthorized owners receive 403 Access denied.

## Security and Validation
- JWT-based authentication.
- Password hashing using bcryptjs.
- Role-based authorization.
- Property ownership verification.
- Required field validation.
- MongoDB ObjectId validation.
- Helmet security middleware.
- Express rate limiting.

## Development Status

### Completed
- Day 1: Project setup and database connection.
- Day 2: Authentication and role-based authorization.
- Day 3: Property CRUD APIs and ownership validation.

### Upcoming
- Day 4: Maintenance Request Management.
