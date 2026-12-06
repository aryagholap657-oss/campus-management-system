from datetime import date, timedelta

from django.contrib.auth import get_user_model
from django.test import Client, TestCase, override_settings
from django.utils import timezone

from .models import (
    Attendance, CampusEvent, EventRegistration, ExamResult, ExamSchedule,
    LibraryBook, LibraryRecord, Notice, Student, Subject,
)


@override_settings(ALLOWED_HOSTS=['localhost', 'testserver'])
class CampusAccessTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.student_user = User.objects.create_user(
            username='ROLL-100', password='Student-Password!2046', first_name='Avery',
        )
        self.student = Student.objects.create(
            user=self.student_user, name='Avery Student', student_id='ROLL-100',
            prn_number='PRN-100', email='avery@example.invalid', course='Computing',
            academic_year='2026', division='A',
        )
        self.other_user = User.objects.create_user(
            username='ROLL-200', password='Student-Password!2046', first_name='Taylor',
        )
        self.other_student = Student.objects.create(
            user=self.other_user, name='Taylor Student', student_id='ROLL-200',
            prn_number='PRN-200', course='Science', academic_year='2026', division='B',
        )
        self.admin = User.objects.create_superuser(
            username='campus-admin', email='admin@example.invalid', password='Admin-Password!2046',
        )
        self.client = Client(HTTP_HOST='localhost')

    def test_student_registration_creates_unique_linked_hashed_login(self):
        registration = {
            'name': 'Morgan Rose', 'student_id': 'ROLL-300', 'prn_number': 'PRN-300',
            'email': 'morgan@example.invalid', 'course': 'Design', 'academic_year': '2026',
            'division': 'C', 'password': 'Lunar!Maple4726', 'confirm_password': 'Lunar!Maple4726',
        }
        response = self.client.post('/student/register/', registration)
        self.assertRedirects(response, '/student/login/')
        student = Student.objects.get(student_id='ROLL-300')
        self.assertEqual(student.name, 'Morgan Rose')
        self.assertEqual(student.user.username, 'ROLL-300')
        self.assertNotEqual(student.user.password, registration['password'])
        self.assertTrue(student.user.check_password(registration['password']))

        login_page = self.client.get('/student/login/')
        self.assertContains(login_page, 'Registration complete for Morgan Rose')
        login = self.client.post('/student/login/', {
            'username': 'ROLL-300', 'password': registration['password'],
        })
        self.assertRedirects(login, '/student/dashboard/')
        dashboard = self.client.get('/student/dashboard/')
        self.assertContains(dashboard, 'Welcome,')
        self.assertContains(dashboard, 'Morgan Rose')
        self.assertRedirects(self.client.post('/student/logout/'), '/arya/')
        self.assertRedirects(self.client.get('/student/dashboard/'), '/student/login/')

        duplicate_roll = {**registration, 'prn_number': 'PRN-301'}
        self.assertEqual(self.client.post('/student/register/', duplicate_roll).status_code, 200)
        self.assertEqual(Student.objects.filter(student_id='ROLL-300').count(), 1)

        duplicate_prn = {**registration, 'student_id': 'ROLL-301'}
        self.assertEqual(self.client.post('/student/register/', duplicate_prn).status_code, 200)
        self.assertFalse(Student.objects.filter(student_id='ROLL-301').exists())

        mismatched_password = {**registration, 'student_id': 'ROLL-302', 'prn_number': 'PRN-302', 'confirm_password': 'Different!2468'}
        self.assertEqual(self.client.post('/student/register/', mismatched_password).status_code, 200)
        self.assertFalse(Student.objects.filter(student_id='ROLL-302').exists())

    def test_login_routes_are_separate_and_protected(self):
        self.assertRedirects(self.client.get('/student/dashboard/'), '/student/login/')
        self.assertRedirects(self.client.get('/campus-admin/dashboard/'), '/campus-admin/login/')

        bad_student_login = self.client.post('/student/login/', {
            'username': 'ROLL-100', 'password': 'wrong-password',
        })
        self.assertEqual(bad_student_login.status_code, 200)
        self.assertContains(bad_student_login, 'Check your roll number and password')

        student_login = self.client.post('/student/login/', {
            'username': 'ROLL-100', 'password': 'Student-Password!2046',
        })
        self.assertRedirects(student_login, '/student/dashboard/')
        student_dashboard = self.client.get('/student/dashboard/')
        self.assertEqual(student_dashboard.status_code, 200)
        self.assertEqual(len(student_dashboard.context['modules']), 6)
        self.assertEqual(
            [item['title'] for item in student_dashboard.context['modules']],
            ['Student Details', 'Attendance', 'Campus Events', 'Exam & Results', 'Library', 'Notices'],
        )
        self.assertContains(student_dashboard, 'Welcome,')
        self.assertContains(student_dashboard, 'Avery Student')
        self.assertRedirects(self.client.get('/campus-admin/dashboard/'), '/campus-admin/login/')

        self.assertRedirects(self.client.post('/student/logout/'), '/arya/')
        self.assertRedirects(self.client.get('/student/dashboard/'), '/student/login/')
        bad_admin_login = self.client.post('/campus-admin/login/', {
            'username': 'campus-admin', 'password': 'wrong-password',
        })
        self.assertEqual(bad_admin_login.status_code, 200)
        self.assertContains(bad_admin_login, 'Check your username and password')
        admin_login = self.client.post('/campus-admin/login/', {
            'username': 'campus-admin', 'password': 'Admin-Password!2046',
        })
        self.assertRedirects(admin_login, '/campus-admin/dashboard/')
        admin_dashboard = self.client.get('/campus-admin/dashboard/')
        self.assertEqual(admin_dashboard.status_code, 200)
        self.assertEqual(len(admin_dashboard.context['modules']), 6)
        self.assertEqual(
            [item['title'] for item in admin_dashboard.context['modules']],
            ['Manage Students', 'Manage Attendance', 'Manage Events', 'Manage Exams & Results', 'Manage Library', 'Manage Notices'],
        )
        self.assertRedirects(self.client.get('/student/dashboard/'), '/student/login/')
        self.assertRedirects(self.client.post('/campus-admin/logout/'), '/arya/')
        self.assertRedirects(self.client.get('/campus-admin/dashboard/'), '/campus-admin/login/')

    def test_student_modules_only_show_their_own_private_records(self):
        subject = Subject.objects.create(name='Networks', code='NET-101', semester='1', academic_year='2026')
        other_subject = Subject.objects.create(name='Chemistry', code='CHEM-101', semester='1', academic_year='2026')
        Attendance.objects.create(student=self.student, subject=subject, date=date.today(), status='present')
        Attendance.objects.create(student=self.other_student, subject=other_subject, date=date.today(), status='absent')
        ExamResult.objects.create(
            student=self.student, exam_name='Midterm', subject=subject, semester='1',
            marks_obtained=80, max_marks=100, result_date=date.today(), published=True,
        )
        ExamResult.objects.create(
            student=self.other_student, exam_name='Private Result', subject=other_subject, semester='1',
            marks_obtained=50, max_marks=100, result_date=date.today(), published=True,
        )
        LibraryBook.objects.create(book_id='BOOK-1', title='Shared Catalogue Book', author='Author', total_copies=1)
        LibraryRecord.objects.create(
            student=self.student, book_title='Avery Loan', author='Author',
            issued_date=date.today(), due_date=date.today() + timedelta(days=5),
        )
        LibraryRecord.objects.create(
            student=self.other_student, book_title='Taylor Private Loan', author='Author',
            issued_date=date.today(), due_date=date.today() + timedelta(days=5),
        )
        Notice.objects.create(title='Published Notice', message='Visible notice', is_published=True)
        Notice.objects.create(title='Draft Notice', message='Hidden notice', is_published=False)

        self.client.force_login(self.student_user)
        for slug in ['students', 'attendance', 'events', 'exams', 'library', 'notices']:
            self.assertEqual(self.client.get(f'/student/modules/{slug}/').status_code, 200, slug)

        attendance_page = self.client.get('/student/modules/attendance/')
        self.assertContains(attendance_page, 'Networks')
        self.assertNotContains(attendance_page, 'Chemistry')
        results_page = self.client.get('/student/modules/exams/')
        self.assertContains(results_page, 'Midterm')
        self.assertNotContains(results_page, 'Private Result')
        library_page = self.client.get('/student/modules/library/')
        self.assertContains(library_page, 'Avery Loan')
        self.assertNotContains(library_page, 'Taylor Private Loan')
        notices_page = self.client.get('/student/modules/notices/')
        self.assertContains(notices_page, 'Published Notice')
        self.assertNotContains(notices_page, 'Draft Notice')

        before = Attendance.objects.filter(student=self.student).count()
        self.client.post('/student/modules/attendance/', {'status': 'absent'})
        self.assertEqual(Attendance.objects.filter(student=self.student).count(), before)

    def test_event_registration_is_unique_and_student_can_edit_only_own_profile(self):
        event = CampusEvent.objects.create(
            title='Open Day', event_date=date.today() + timedelta(days=5),
            location='Main Hall', published=True, registration_open=True,
        )
        self.client.force_login(self.student_user)
        self.client.post(f'/student/events/{event.pk}/register/')
        self.client.post(f'/student/events/{event.pk}/register/')
        self.assertEqual(EventRegistration.objects.filter(student=self.student, event=event).count(), 1)

        response = self.client.post('/student/modules/students/', {
            'name': 'Avery Updated', 'student_id': self.student.student_id,
            'prn_number': 'PRN-100', 'email': 'avery-updated@example.invalid',
            'mobile': '5550101', 'course': 'Computing', 'academic_year': '2026', 'division': 'A',
        })
        self.assertRedirects(response, '/student/modules/students/')
        self.student.refresh_from_db()
        self.assertEqual(self.student.name, 'Avery Updated')
        self.assertEqual(self.student_user.username, 'ROLL-100')


@override_settings(ALLOWED_HOSTS=['localhost', 'testserver'])
class AdminModuleTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.admin = User.objects.create_superuser(
            username='module-admin', email='module-admin@example.invalid', password='Admin-Password!2046',
        )
        self.client = Client(HTTP_HOST='localhost')
        self.client.force_login(self.admin)

    def test_admin_can_manage_all_six_module_areas(self):
        for slug in ['students', 'attendance', 'events', 'exams', 'library', 'notices']:
            self.assertEqual(self.client.get(f'/campus-admin/modules/{slug}/').status_code, 200, slug)
        for slug in ['results', 'subjects']:
            self.assertEqual(self.client.get(f'/campus-admin/modules/{slug}/').status_code, 404, slug)

        student_data = {
            'name': 'Module Student', 'student_id': 'MODULE-100', 'prn_number': 'MODULE-PRN-100',
            'email': 'module-student@example.invalid', 'mobile': '5550200', 'course': 'Design',
            'academic_year': '2026', 'division': 'C', 'password': 'Secure-Student!2046',
        }
        response = self.client.post('/campus-admin/modules/students/', student_data)
        self.assertRedirects(response, '/campus-admin/modules/students/')
        student = Student.objects.get(student_id='MODULE-100')
        self.assertTrue(student.user.check_password('Secure-Student!2046'))
        self.assertEqual(self.client.get(f'/campus-admin/students/{student.pk}/').status_code, 200)

        response = self.client.post('/campus-admin/modules/attendance/', {
            'action': 'subjects', 'subjects-name': 'Design Studio', 'subjects-code': 'DS-101',
            'subjects-semester': '1', 'subjects-academic_year': '2026',
        })
        self.assertEqual(response.status_code, 302)
        subject = Subject.objects.get(code='DS-101')

        attendance_payload = {
            'student': student.pk, 'subject': subject.pk, 'date': date.today().isoformat(),
            'lecture_number': '1', 'status': 'present',
        }
        self.client.post('/campus-admin/modules/attendance/', attendance_payload)
        self.client.post('/campus-admin/modules/attendance/', attendance_payload)
        self.assertEqual(Attendance.objects.filter(student=student, subject=subject).count(), 1)

        event_response = self.client.post('/campus-admin/modules/events/', {
            'title': 'Design Showcase', 'event_date': (date.today() + timedelta(days=3)).isoformat(),
            'event_time': '10:00', 'location': 'Studio', 'description': 'Student work showcase',
            'registration_open': 'on', 'published': 'on',
        })
        event = CampusEvent.objects.get(title='Design Showcase')
        self.assertEqual(event_response.status_code, 302)
        self.assertEqual(self.client.get(f'/campus-admin/events/{event.pk}/registrations/').status_code, 200)

        schedule_response = self.client.post('/campus-admin/modules/exams/', {
            'semester': '1', 'subject': subject.pk,
            'exam_date': (date.today() + timedelta(days=10)).isoformat(),
            'exam_time': '09:00', 'venue': 'Room 4', 'published': 'on',
        })
        self.assertEqual(schedule_response.status_code, 302)
        self.assertEqual(ExamSchedule.objects.filter(subject=subject).count(), 1)

        result_response = self.client.post('/campus-admin/modules/exams/', {
            'action': 'results', 'results-student': student.pk, 'results-exam_name': 'Portfolio Review',
            'results-subject': subject.pk, 'results-semester': '1', 'results-marks_obtained': '90',
            'results-max_marks': '100', 'results-result_date': date.today().isoformat(), 'results-published': 'on',
        })
        self.assertEqual(result_response.status_code, 302)
        result = ExamResult.objects.get(student=student)
        self.assertTrue(result.published)
        edit_result = self.client.post(f'/campus-admin/modules/exams/{result.pk}/edit/?resource=results', {
            'student': student.pk, 'exam_name': 'Portfolio Review', 'subject': subject.pk,
            'semester': '1', 'marks_obtained': '95', 'max_marks': '100',
            'result_date': date.today().isoformat(), 'published': 'on',
        })
        self.assertEqual(edit_result.status_code, 302)
        result.refresh_from_db()
        self.assertEqual(result.marks_obtained, 95)

        book_response = self.client.post('/campus-admin/modules/library/', {
            'book_id': 'DS-BOOK-1', 'title': 'Design Handbook', 'author': 'A. Writer', 'total_copies': '2',
        })
        book = LibraryBook.objects.get(book_id='DS-BOOK-1')
        self.assertEqual(book_response.status_code, 302)
        self.assertEqual(book.available_copies, 2)
        issue_response = self.client.post('/campus-admin/modules/library/', {
            'action': 'issue', 'student': student.pk, 'book': book.pk,
            'issued_date': date.today().isoformat(), 'due_date': (date.today() + timedelta(days=14)).isoformat(),
        })
        loan = LibraryRecord.objects.get(student=student, book=book)
        book.refresh_from_db()
        self.assertEqual(issue_response.status_code, 302)
        self.assertEqual(book.available_copies, 1)
        self.client.post(f'/campus-admin/library/loans/{loan.pk}/return/')
        book.refresh_from_db()
        self.assertEqual(book.available_copies, 2)

        notice_response = self.client.post('/campus-admin/modules/notices/', {
            'title': 'Portfolio Deadline', 'message': 'Submit by Friday.',
            'posted_at': timezone.now().strftime('%Y-%m-%dT%H:%M'), 'audience': 'students',
            'is_important': 'on', 'is_published': 'on',
        })
        notice = Notice.objects.get(title='Portfolio Deadline')
        self.assertEqual(notice_response.status_code, 302)
        self.assertTrue(notice.is_published)

        edit_response = self.client.post(f'/campus-admin/modules/notices/{notice.pk}/edit/', {
            'title': 'Updated Deadline', 'message': 'Updated details.',
            'posted_at': timezone.now().strftime('%Y-%m-%dT%H:%M'), 'audience': 'students',
            'is_important': 'on', 'is_published': 'on',
        })
        self.assertEqual(edit_response.status_code, 302)
        notice.refresh_from_db()
        self.assertEqual(notice.title, 'Updated Deadline')
        delete_response = self.client.post(f'/campus-admin/modules/notices/{notice.pk}/delete/')
        self.assertEqual(delete_response.status_code, 302)
        self.assertFalse(Notice.objects.filter(pk=notice.pk).exists())

    def test_non_admin_cannot_open_management_pages(self):
        user = get_user_model().objects.create_user(username='regular-user', password='Student-Password!2046')
        client = Client(HTTP_HOST='localhost')
        client.force_login(user)
        self.assertRedirects(client.get('/campus-admin/dashboard/'), '/campus-admin/login/')
        self.assertRedirects(client.get('/campus-admin/modules/students/'), '/campus-admin/login/')
