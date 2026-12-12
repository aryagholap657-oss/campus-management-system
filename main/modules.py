from .forms import (
    AttendanceAdminForm, CampusEventForm, ExamScheduleForm, LibraryBookForm,
    StudentAdminForm,
)
from .models import (
    Attendance, CampusEvent, ExamSchedule, LibraryBook, Notice, Student,
)


MODULES = {
    'students': {
        'student_title': 'Student Details', 'admin_title': 'Manage Students',
        'student_description': 'View and update your student profile.',
        'admin_description': 'Search, view, and manage existing student records.',
        'icon': '◉', 'model': Student, 'form_class': StudentAdminForm,
        'fields': [
            'prn_number', 'name', 'student_id', 'course', 'academic_year', 'year',
            'division', 'email', 'mobile', 'admission_date', 'address',
        ],
        'columns': [
            'prn_number', 'name', 'student_id', 'course', 'academic_year', 'year',
            'division', 'email', 'mobile', 'admission_date', 'address',
        ],
    },
    'attendance': {
        'student_title': 'Attendance', 'admin_title': 'Manage Attendance',
        'student_description': 'View subject-wise attendance and your overall attendance.',
        'admin_description': 'Mark and correct attendance for each student, subject, and lecture.',
        'icon': '✓', 'model': Attendance, 'form_class': AttendanceAdminForm,
        'fields': ['student', 'subject', 'date', 'lecture_number', 'status'],
        'columns': ['student', 'subject', 'date', 'lecture_number', 'status'],
        'student_relation': True,
    },
    'events': {
        'student_title': 'Campus Events', 'admin_title': 'Manage Events',
        'student_description': 'Browse college events and register for available activities.',
        'admin_description': 'Create and update events, and review student registrations.',
        'icon': '◷', 'model': CampusEvent, 'form_class': CampusEventForm,
        'fields': [
            'title', 'category', 'description', 'event_date', 'event_time', 'end_time',
            'location', 'organizer', 'faculty_coordinator', 'registration_deadline',
            'max_participants', 'registration_open', 'published',
        ],
        'columns': [
            'title', 'category', 'description', 'event_date', 'event_time', 'end_time',
            'location', 'organizer', 'faculty_coordinator', 'registration_deadline',
            'max_participants', 'registration_open', 'published',
        ],
    },
    'exams': {
        'student_title': 'Exam & Results', 'admin_title': 'Manage Exams & Results',
        'student_description': 'See published exam schedules and your published results.',
        'admin_description': 'Create examination timetables and publish student results.',
        'icon': '▦', 'model': ExamSchedule, 'form_class': ExamScheduleForm,
        'fields': [
            'exam_name', 'exam_type', 'academic_year', 'semester', 'subject',
            'exam_date', 'exam_time', 'venue', 'max_marks', 'published',
        ],
        'columns': [
            'exam_name', 'exam_type', 'academic_year', 'semester', 'subject',
            'exam_date', 'exam_time', 'venue', 'max_marks', 'published',
        ],
    },
    'library': {
        'student_title': 'Library', 'admin_title': 'Manage Library',
        'student_description': 'Browse the book collection and view your loans and due dates.',
        'admin_description': 'Manage book inventory, issue books, and record returns.',
        'icon': '▤', 'model': LibraryBook, 'form_class': LibraryBookForm,
        'fields': [
            'book_id', 'title', 'author', 'isbn', 'category', 'publisher',
            'publication_year', 'total_copies', 'available_copies', 'shelf_number',
        ],
        'columns': [
            'book_id', 'title', 'author', 'isbn', 'category', 'publisher',
            'publication_year', 'total_copies', 'available_copies', 'shelf_number',
        ],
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
