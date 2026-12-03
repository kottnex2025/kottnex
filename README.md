# KOTTNEX — Full-Stack Fashion E-commerce Platform

A modern, responsive fashion e-commerce platform developed for **KOTTNEX Apparels**, designed to provide a seamless online shopping experience with product management, secure authentication, inventory handling, and administrative controls.

## 🌐 Live Application

| Platform | Link |
|---|---|
| Customer Storefront | [kottnex.com](https://www.kottnex.com) |
| Admin Dashboard | [Admin Panel](https://www.kottnex.com/admin) |

## 📸 Application Preview

| Homepage | Product Details | Admin Dashboard |
|---|---|---|
| ![KOTTNEX homepage](screenshots/homepage.png) | ![Product details](screenshots/product-page.png) | ![Admin dashboard](screenshots/admin-dashboard.png) |

## ✨ Key Features

### 🛍️ Customer Storefront
- Responsive and mobile-friendly shopping interface.
- Product catalog with category-based browsing.
- Product discovery and filtering.
- Product details with pricing and discount information.
- Size and color variant selection.
- Product availability and stock information.
- Optimized product images and media delivery.

### ⚙️ Admin Dashboard
- Dedicated administrative interface.
- Product creation, updating, and management.
- Inventory and stock management.
- Product category and variant management.
- Promotional content and product information management.
- Administrative access based on user roles.

### 🔐 Authentication & Security
- Authentication integration using Clerk.
- Role-based access control for administrative operations.
- Protected administrative routes.
- Server-side validation for sensitive operations.
- Environment-based configuration for private credentials.

### 🖼️ Media Management
- Cloudinary integration for image uploads.
- Cloud-based product image storage.
- Optimized image delivery through CDN infrastructure.

### 🗄️ Database Management
- MongoDB Atlas for persistent data storage.
- Mongoose for database modeling and operations.
- Structured product data management.
- Product attributes including categories, pricing, sizes, colors, and stock.

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| React.js | Frontend user interface |
| Vite | Frontend development and build tooling |
| Tailwind CSS | Responsive UI styling |
| React Router | Client-side navigation |
| Node.js | Backend runtime |
| Express.js | REST API and server-side logic |
| MongoDB Atlas | Cloud database |
| Mongoose | Database modeling |
| Clerk | Authentication |
| Cloudinary | Image storage and delivery |
| Git & GitHub | Version control and source management |
| Vercel | Frontend deployment |
| Render | Backend deployment |

## 🏗️ Application Architecture

KOTTNEX follows a client-server architecture in which the frontend communicates with the backend through REST APIs.

```text
             CUSTOMER / ADMIN
                    |
                    ▼
          ┌──────────────────┐
          │   React + Vite   │
          │    Frontend      │
          └────────┬─────────┘
                   |
                REST API
                   |
                   ▼
          ┌──────────────────┐
          │ Node.js + Express│
          │     Backend      │
          └────────┬─────────┘
                   |
          ┌────────┼──────────┐
          |        |          |
          ▼        ▼          ▼
       MongoDB   Clerk    Cloudinary
       Database  Auth     Media Storage
```

### How It Works

1. The React frontend provides the shopping interface and administrative dashboard.
2. Express APIs handle application requests and business logic.
3. MongoDB Atlas stores application data.
4. Clerk handles authentication and user sessions.
5. Cloudinary manages product images and media assets.
6. Vercel and Render host the frontend and backend respectively.

## 📂 Project Structure

The application is organized into separate frontend and backend components.

```text
KOTTNEX/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── assets/
│   │   └── ...
│   └── package.json
│
├── server/
│   ├── controllers/
│   ├── routes/
│   ├── models/
│   ├── middleware/
│   ├── config/
│   └── package.json
│
├── README.md
└── .gitignore
```

*Note: This is an illustrative structure. Actual directories may vary depending on the project implementation.*

## 🚀 Local Development Setup

### Prerequisites

- Node.js and npm
- MongoDB Atlas account or MongoDB instance
- Clerk credentials (if authentication is enabled)
- Cloudinary account

### 1. Clone the Repository

```bash
git clone YOUR_REPOSITORY_URL
cd kottnex
```

### 2. Install Dependencies

Install frontend dependencies:

```bash
cd client
npm install
```

Install backend dependencies:

```bash
cd ../server
npm install
```

### 3. Configure Environment Variables

Create environment files locally. Never commit actual credentials or secret keys.

**Frontend configuration (`client/.env`)**

```env
VITE_API_URL=http://localhost:5000
VITE_CLERK_PUBLISHABLE_KEY=your_publishable_key
```

**Backend configuration (`server/.env`)**

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string

CLIENT_URL=http://localhost:5173

CLERK_SECRET_KEY=your_clerk_secret_key
CLERK_AUTHORIZED_PARTIES=http://localhost:5173
CLERK_ADMIN_USER_IDS=your_admin_user_id

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

Use the actual environment variable names required by your application. Values above are placeholders, not working credentials.

### 4. Start the Development Servers

Start the backend:

```bash
cd server
npm run dev
```

Start the frontend in a separate terminal:

```bash
cd client
npm run dev
```

The application will be available at the local development URL provided by Vite.

## ☁️ Deployment

The application uses cloud-based deployment services.

| Service | Responsibility |
|---|---|
| Vercel | Frontend hosting |
| Render | Backend hosting |
| MongoDB Atlas | Database hosting |
| Cloudinary | Image storage and CDN |

Production environment variables are configured through the respective hosting platforms rather than committed to the repository.

## 🔒 Security & Privacy

Security and privacy are important considerations in the project.

- Sensitive credentials are maintained in environment variables.
- Secret keys are not included in the repository.
- Administrative access is protected through role-based authorization.
- Backend operations handle application-side validation.
- Database credentials and private configuration remain outside the public documentation.

## 📌 Project Information

| Detail | Information |
|---|---|
| Project | KOTTNEX |
| Category | Fashion E-commerce |
| Application Type | Full-Stack Web Application |
| Architecture | Client-Server |
| Frontend | React.js |
| Backend | Node.js & Express.js |
| Database | MongoDB Atlas |
| Deployment | Vercel & Render |
| Status | Deployed and maintained |

## 👨‍💻 Developer

**Fardin Ahmad**

Full-Stack Web Developer

- GitHub: [@Samsudin9875](https://github.com/Samsudin9875)
- Project: [KOTTNEX](https://www.kottnex.com)

---

*Developed and maintained by Fardin Ahmad for KOTTNEX Apparels.*