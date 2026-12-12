from datetime import date, time, timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.utils import timezone

from main.models import (
    CampusEvent, ExamSchedule, LibraryBook, Notice, Subject,
)


class Command(BaseCommand):
    help = 'Seed realistic college sample catalog data (subjects, events, exam schedules, books, notices) idempotently.'

    def handle(self, *args, **options):
        today = timezone.localdate()

        subjects_data = [
            ('CS-301', 'Data Structures & Algorithms', 'Sem 3', '2026-27'),
            ('CS-302', 'Database Management Systems', 'Sem 3', '2026-27'),
            ('CS-303', 'Operating Systems', 'Sem 4', '2026-27'),
            ('EC-204', 'Computer Networks', 'Sem 4', '2026-27'),
            ('MA-201', 'Discrete Mathematics', 'Sem 3', '2026-27'),
            ('SE-401', 'Software Engineering', 'Sem 5', '2026-27'),
        ]
        subjects = {}
        for code, name, semester, academic_year in subjects_data:
            obj, _ = Subject.objects.get_or_create(
                code=code,
                defaults={'name': name, 'semester': semester, 'academic_year': academic_year},
            )
            subjects[code] = obj

        events_data = [
            {
                'title': 'Annual Tech & Innovation Symposium 2026',
                'category': 'Technical',
                'event_date': today + timedelta(days=10),
                'event_time': time(9, 30),
                'end_time': time(16, 30),
                'location': 'Dr. A. P. J. Abdul Kalam Auditorium',
                'description': 'Inter-departmental hackathon, AI project showcase, and industry keynote sessions.',
                'organizer': 'Department of Computer Engineering',
                'faculty_coordinator': 'Prof. Deshmukh',
                'registration_deadline': today + timedelta(days=8),
                'max_participants': 180,
                'registration_open': True,
                'published': True,
            },
            {
                'title': 'Campus Placement Readiness & Mock Interviews',
                'category': 'Career & Placement',
                'event_date': today + timedelta(days=16),
                'event_time': time(10, 0),
                'end_time': time(15, 0),
                'location': 'Training & Placement Seminar Hall',
                'description': 'Resume clinics, aptitude workshops, and technical mock interviews with alumni mentors.',
                'organizer': 'Training & Placement Cell',
                'faculty_coordinator': 'Dr. Kulkarni',
                'registration_deadline': today + timedelta(days=13),
                'max_participants': 120,
                'registration_open': True,
                'published': True,
            },
            {
                'title': 'Spring Cultural & Performing Arts Fest',
                'category': 'Cultural',
                'event_date': today + timedelta(days=24),
                'event_time': time(14, 0),
                'end_time': time(20, 0),
                'location': 'Central Campus Amphitheatre',
                'description': 'Student music ensembles, drama showcases, photography exhibition, and club stalls.',
                'organizer': 'Student Cultural Council',
                'faculty_coordinator': 'Prof. Nair',
                'registration_deadline': today + timedelta(days=20),
                'max_participants': 350,
                'registration_open': True,
                'published': True,
            },
        ]
        for item in events_data:
            CampusEvent.objects.get_or_create(
                title=item['title'],
                defaults=item,
            )

        schedules_data = [
            ('End Semester Theory 2026', 'Final', '2026-27', 'Sem 3', subjects['CS-301'], today + timedelta(days=18), time(10, 0), 'Examination Block A - Hall 101', Decimal('100')),
            ('End Semester Theory 2026', 'Final', '2026-27', 'Sem 3', subjects['CS-302'], today + timedelta(days=21), time(10, 0), 'Examination Block A - Hall 102', Decimal('100')),
            ('Mid-Term Internal Assessment', 'Internal', '2026-27', 'Sem 4', subjects['EC-204'], today + timedelta(days=12), time(14, 0), 'Engineering Wing - Room 204', Decimal('50')),
        ]
        for exam_name, exam_type, academic_year, semester, subject, exam_date, exam_time, venue, max_marks in schedules_data:
            ExamSchedule.objects.get_or_create(
                exam_name=exam_name,
                subject=subject,
                semester=semester,
                defaults={
                    'exam_type': exam_type,
                    'academic_year': academic_year,
                    'exam_date': exam_date,
                    'exam_time': exam_time,
                    'venue': venue,
                    'max_marks': max_marks,
                    'published': True,
                },
            )

        books_data = [
            ('LIB-101', 'Introduction to Algorithms', 'Thomas H. Cormen', 'Computer Science', '9780262046305', 'MIT Press', 2022, 6, 'CS-A1'),
            ('LIB-102', 'Database System Concepts', 'Abraham Silberschatz', 'Databases', '9780078022159', 'McGraw Hill', 2020, 5, 'CS-A2'),
            ('LIB-103', 'Operating System Concepts', 'Greg Gagne', 'Systems', '9781119800361', 'Wiley', 2021, 4, 'CS-B1'),
            ('LIB-104', 'Computer Networking: A Top-Down Approach', 'James F. Kurose', 'Networking', '9780136681557', 'Pearson', 2021, 5, 'EC-C3'),
            ('LIB-105', 'Clean Architecture', 'Robert C. Martin', 'Software Engineering', '9780134494166', 'Prentice Hall', 2018, 3, 'SE-D1'),
        ]
        for book_id, title, author, category, isbn, publisher, year, copies, shelf in books_data:
            LibraryBook.objects.get_or_create(
                book_id=book_id,
                defaults={
                    'title': title,
                    'author': author,
                    'category': category,
                    'isbn': isbn,
                    'publisher': publisher,
                    'publication_year': year,
                    'total_copies': copies,
                    'available_copies': copies,
                    'shelf_number': shelf,
                },
            )

        notices_data = [
            (
                'Semester Examination Form Submission Window Open',
                'All undergraduate students must verify their subject registrations and submit examination forms via the Academic Office before the closing date.',
                'all',
                True,
                True,
            ),
            (
                'Extended Central Library Reading Room Hours',
                'The Central Library reading hall will remain open from 8:00 AM to 9:30 PM Monday through Saturday ahead of semester assessments.',
                'all',
                False,
                True,
            ),
            (
                'Mandatory 75% Attendance Review Notification',
                'Students are advised to review their subject-wise attendance in the Attendance module. Medical leave documents must be submitted within 5 working days.',
                'students',
                True,
                True,
            ),
        ]
        for title, message, audience, is_important, is_published in notices_data:
            Notice.objects.get_or_create(
                title=title,
                defaults={
                    'message': message,
                    'audience': audience,
                    'is_important': is_important,
                    'is_published': is_published,
                },
            )

        self.stdout.write(self.style.SUCCESS('Campus catalog sample data verified/seeded successfully.'))
