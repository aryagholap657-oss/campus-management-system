# Campus Management System

A responsive campus portal built with Django templates, HTML, CSS, and a small amount of JavaScript. It provides separate student and admin experiences with a navy, teal, white, and light-grey SaaS theme.

## Project Overview

Students can register with their name, roll number, and password, then sign in with all three. A name and roll number pair must be unique; the same roll number can be used with a different name. Admins sign in separately with an authorized staff username and password. Authentication and sessions use Django's built-in authentication system.

The project currently uses **SQLite only**. Django stores local data in `db.sqlite3` in the project directory. MySQL is not configured or required.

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
- No separate database server is needed; SQLite is included with Python.

The Python package list is in `requirements.txt`. Django is the only external Python package required by the project.

## Installation and Setup

Open a terminal in the directory containing `manage.py`.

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

Apply the Django migrations to initialize or update the local SQLite schema:

```bash
python manage.py migrate
```

Migrations update the schema while keeping existing database records. Do not delete `db.sqlite3` if you need to keep the data already stored on your computer.

## Run the Project

Start Django's development server:

```bash
python manage.py runserver
```

Open the home page at <http://127.0.0.1:8000/arya/>.

### Account Pages

- Student registration: <http://127.0.0.1:8000/student/register/> — students register with their name, roll number, and password.
- Student login: <http://127.0.0.1:8000/student/login/> — sign in with the registered name, roll number, and password.
- Admin login: <http://127.0.0.1:8000/campus-admin/login/> — admin registration is disabled. A developer or system administrator creates authorized accounts securely from the project environment with `python manage.py createsuperuser` (or by creating a staff user through Django's trusted management tools). Never add credentials to source code.

Passwords are stored using Django's password hashing. Student and admin sign-in routes are separate, and dashboards check the user's role.

## Run the Tests

The project includes Django tests for authentication, role access, and module behavior. Run them with:

```bash
python manage.py test main
```

## Project Structure

```text
config/                 Django project settings and URL configuration
main/                   Campus app: models, views, forms, templates, static files
main/migrations/        Database schema migrations
manage.py               Django command-line entry point
requirements.txt        Python dependencies
db.sqlite3               Local SQLite database (created/used by Django)
```

## Team Member Contributions

Fill in this table with your group's names and contributions. Avoid adding passwords, secret keys, or student records.

| Team member | Contribution |
| --- | --- |
| Member 1 |  Project coordination and integration Student profiles and authentication |
| Member 2 | Attendance, events, and exams |
| Member 3 | Library, notices, and interface styling |

## Sharing Notes

- Share source code and `requirements.txt`; each group member can create a local virtual environment and SQLite database.
- Keep credentials, secret keys, and personal student data out of shared documentation and source control.
- This README covers local development only. The project has not been deployed.
