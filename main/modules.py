from .forms import LibraryBookForm, StudentAdminForm
from .models import (
    Attendance, CampusEvent, ExamSchedule, LibraryBook, Notice, Student,
)


MODULES = {
    'students': {
        'student_title': 'Student Details', 'admin_title': 'Manage Students',
        'student_description': 'View and update your student profile.',
        'admin_description': 'Create accounts, search profiles, and manage student records.',
        'icon': '◉', 'model': Student, 'form_class': StudentAdminForm,
        'fields': ['name', 'student_id', 'prn_number', 'email', 'mobile', 'course', 'academic_year', 'division'],
        'columns': ['student_id', 'name', 'prn_number', 'email', 'mobile', 'course', 'academic_year', 'division'],
    },
    'attendance': {
        'student_title': 'Attendance', 'admin_title': 'Manage Attendance',
        'student_description': 'View subject-wise attendance and your overall attendance.',
        'admin_description': 'Mark and correct attendance for each student, subject, and lecture.',
        'icon': '✓', 'model': Attendance,
        'fields': ['student', 'subject', 'date', 'lecture_number', 'status'],
        'columns': ['student', 'subject', 'date', 'lecture_number', 'status'],
        'student_relation': True,
    },
    'events': {
        'student_title': 'Campus Events', 'admin_title': 'Manage Events',
        'student_description': 'Browse college events and register for available activities.',
        'admin_description': 'Create and update events, and review student registrations.',
        'icon': '◷', 'model': CampusEvent,
        'fields': ['title', 'event_date', 'event_time', 'location', 'description', 'registration_open', 'published'],
        'columns': ['title', 'event_date', 'event_time', 'location', 'description', 'published'],
    },
    'exams': {
        'student_title': 'Exam & Results', 'admin_title': 'Manage Exams & Results',
        'student_description': 'See published exam schedules and your published results.',
        'admin_description': 'Create examination timetables and publish student results.',
        'icon': '▦', 'model': ExamSchedule,
        'fields': ['semester', 'subject', 'exam_date', 'exam_time', 'venue', 'published'],
        'columns': ['semester', 'subject', 'exam_date', 'exam_time', 'venue', 'published'],
    },
    'library': {
        'student_title': 'Library', 'admin_title': 'Manage Library',
        'student_description': 'Browse the book collection and view your loans and due dates.',
        'admin_description': 'Manage book inventory, issue books, and record returns.',
        'icon': '▤', 'model': LibraryBook, 'form_class': LibraryBookForm,
        'fields': ['book_id', 'title', 'author', 'total_copies', 'available_copies'],
        'columns': ['book_id', 'title', 'author', 'total_copies', 'available_copies'],
    },
    'notices': {
        'student_title': 'Notices', 'admin_title': 'Manage Notices',
        'student_description': 'Read the latest published campus notices.',
        'admin_description': 'Create, edit, publish, and mark important notices.',
        'icon': '≡', 'model': Notice,
        'fields': ['title', 'message', 'posted_at', 'audience', 'is_important', 'is_published'],
        'columns': ['title', 'posted_at', 'audience', 'is_important', 'is_published', 'message'],
    },
}

STUDENT_DASHBOARD_MODULES = ('students', 'attendance', 'events', 'exams', 'library', 'notices')
ADMIN_DASHBOARD_MODULES = ('students', 'attendance', 'events', 'exams', 'library', 'notices')
