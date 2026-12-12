# Campus Management System

A responsive campus portal with a React frontend and a Django backend. It provides separate student and admin experiences with the existing navy, teal, white, and light-grey theme.

## Project Overview

Students can register with their name, roll number, and password, then sign in with all three. A name and roll number pair must be unique; the same roll number can be used with a different name. Admins sign in separately with an authorized staff username and password. Authentication and sessions use Django's built-in authentication system.

The backend uses **MySQL** for campus data. Configure the connection in `.env`; database credentials must stay out of source control. Existing Django views and templates remain available for compatibility.

## The Six Modules

Both dashboards contain the same six main modules, with role-appropriate access:

1. **Student Details** — Students view and update their own profile. Admins search and manage existing profiles.
2. **Attendance** — Students review subject-wise attendance. Admins manage subjects and attendance records.
3. **Campus Events** — Students browse events and register. Admins manage events and registrations.
4. **Exam & Results** — Students view published exam schedules and results. Admins manage schedules, enter marks, and publish results.
5. **Library** — Students browse books and their own loan records. Admins manage books, issue books, and record returns.
6. **Notices** — Students view published notices. Admins create, edit, publish, and manage notices.

Subject management is part of Attendance, and result management is part of Exam & Results; they are not separate dashboard modules.

## Requirements

- Python 3.12 or a newer version supported by the project's Django 6.1 requirement. See the [Django Python compatibility guide](https://docs.djangoproject.com/en/6.1/faq/install/#what-python-version-can-i-use-with-django).
- pip
- A running MySQL server.
- Node.js and npm to build the React frontend.

The Python package list is in `requirements.txt`. React and Vite dependencies are declared in `frontend/package.json`.

## Installation and Setup

Open a terminal in the **outer repository root**: the directory that contains `frontend/`, `config/`, `main/`, and `manage.py`.

There is also a nested `Campusmanagement-Django/` directory with a separate legacy Django copy. Do not start the site from that nested directory: its settings use SQLite and its URL configuration does not serve the React app or JSON API. Keep using the outer project; no files or databases need to be removed.

### Windows PowerShell

```powershell
py -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

### macOS or Linux

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

Copy `.env.example` to `.env`, configure the MySQL connection and `DJANGO_SECRET_KEY`, then apply Django migrations:

```bash
python manage.py migrate
```

Migrations update the schema while keeping existing database records. Do not delete your database if you need to keep its data.

Build the React frontend from the project root:

```powershell
cd frontend
npm install
npm run build
cd ..
```

## Run the Project

### Django-served React build

Build the frontend from the outer project root:

```bash
cd frontend
npm install
npm run build
cd ..
```

Then start Django from the outer project root:

```powershell
python manage.py runserver 127.0.0.1:8000
```

Open the campus homepage at <http://127.0.0.1:8000/>. Django serves the built React files from `main/static/main/react/`. The frontend uses Django session authentication and JSON endpoints under `/api/`.

### React/Vite development mode

Keep Django running in one terminal, then use a second terminal:

```powershell
cd frontend
npm install
npm run dev -- --host 127.0.0.1
```

Open <http://127.0.0.1:5173/>. Vite proxies `/api` requests to Django at `http://127.0.0.1:8000`; do not open the nested legacy project when using this workflow.

### Account Pages

- Student registration: <http://127.0.0.1:8000/student/register/> — students register with their name, roll number, and password.
- Student login: <http://127.0.0.1:8000/student/login/> — sign in with the registered name, roll number, and password.
- Admin login: <http://127.0.0.1:8000/campus-admin/login/> — admin registration is disabled. A developer or system administrator creates authorized accounts securely with `python manage.py createsuperuser` or another trusted Django management tool. Never add credentials to source code.

Passwords are stored using Django's password hashing. Student and admin sign-in routes are separate, and dashboards check the user's role.

## Run the Tests

The project includes Django tests for authentication, role access, and module behavior. Run them with:

```bash
python manage.py test main
```

## Project Structure

```text
config/                 Django project settings and URL configuration
main/                   Campus app: models, views, JSON API, templates, static files
frontend/               React app source and Vite build configuration
main/migrations/        Database schema migrations
manage.py               Django command-line entry point
requirements.txt        Python dependencies
```



## Sharing Notes

- Share source code and `requirements.txt`; each group member can create a local virtual environment and SQLite database.
- Keep credentials, secret keys, and personal student data out of shared documentation and source control.
- This README covers local development only. The project has not been deployed.
