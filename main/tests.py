import json
from datetime import date, timedelta
from decimal import Decimal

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
            'name': 'Morgan Rose', 'student_id': 'ROLL-300', 'password': 'Lunar!Maple4726',
        }
        response = self.client.post(
            '/api/auth/register/', json.dumps(registration), content_type='application/json',
        )
        self.assertEqual(response.status_code, 200)
        student = Student.objects.get(student_id='ROLL-300')
        self.assertEqual(student.name, 'Morgan Rose')
        self.assertIsNotNone(student.user)
        self.assertNotEqual(student.user.password, registration['password'])
        self.assertTrue(student.user.check_password(registration['password']))

        login = self.client.post(
            '/api/auth/login/',
            data=json.dumps({
                'role': 'student', 'name': 'Morgan Rose', 'student_id': 'ROLL-300',
                'password': registration['password'],
            }),
            content_type='application/json',
        )
        self.assertEqual(login.status_code, 200)
        self.assertEqual(self.client.get('/api/session/').json()['role'], 'student')

        duplicate = self.client.post(
            '/api/auth/register/', json.dumps(registration), content_type='application/json',
        )
        self.assertEqual(duplicate.status_code, 400)
        self.assertEqual(Student.objects.filter(student_id='ROLL-300').count(), 1)

        invalid_password = self.client.post(
            '/api/auth/register/',
            data=json.dumps({**registration, 'student_id': 'ROLL-302', 'password': 'short'}),
            content_type='application/json',
        )
        self.assertEqual(invalid_password.status_code, 400)
        self.assertFalse(Student.objects.filter(student_id='ROLL-302').exists())

    def test_student_registration_links_to_existing_admin_record(self):
        payload = {
            'name': 'Existing Campus Student', 'student_id': 'LINK-400',
            'prn_number': 'LINK-PRN-400', 'email': 'linked@example.invalid',
            'mobile': '5550400', 'course': 'Computing', 'academic_year': '2026',
            'division': 'A',
        }
        self.client.force_login(self.admin)
        created = self.client.post(
            '/api/admin/modules/students/',
            data=json.dumps(payload), content_type='application/json',
        )
        self.assertEqual(created.status_code, 200)
        student = Student.objects.get(prn_number='LINK-PRN-400')
        original_pk = student.pk
        original_count = Student.objects.count()

        self.client.post('/api/auth/logout/', data='{}', content_type='application/json')
        registered = self.client.post(
            '/api/auth/register/',
            data=json.dumps({
                'name': 'Existing Campus Student', 'student_id': 'LINK-400',
                'password': 'Linked-Student!2046',
            }),
            content_type='application/json',
        )
        self.assertEqual(registered.status_code, 200)
        student.refresh_from_db()
        self.assertEqual(student.pk, original_pk)
        self.assertEqual(Student.objects.count(), original_count)
        self.assertEqual(student.prn_number, 'LINK-PRN-400')
        self.assertEqual(student.course, 'Computing')
        self.assertTrue(student.user.check_password('Linked-Student!2046'))

        login = self.client.post(
            '/api/auth/login/',
            data=json.dumps({
                'role': 'student', 'name': 'Existing Campus Student',
                'student_id': 'LINK-400', 'password': 'Linked-Student!2046',
            }),
            content_type='application/json',
        )
        self.assertEqual(login.status_code, 200)
        profile = self.client.get('/api/session/').json()['profile']['values']
        self.assertEqual(profile['prn_number'], 'LINK-PRN-400')
        self.assertEqual(profile['course'], 'Computing')

    def test_login_routes_are_separate_and_protected(self):
        bad_student_login = self.client.post(
            '/api/auth/login/',
            data=json.dumps({
                'role': 'student', 'name': 'Avery Student', 'student_id': 'ROLL-100',
                'password': 'wrong-password',
            }),
            content_type='application/json',
        )
        self.assertEqual(bad_student_login.status_code, 401)

        student_login = self.client.post(
            '/api/auth/login/',
            data=json.dumps({
                'role': 'student', 'name': 'Avery Student', 'student_id': 'ROLL-100',
                'password': 'Student-Password!2046',
            }),
            content_type='application/json',
        )
        self.assertEqual(student_login.status_code, 200)
        self.assertEqual(self.client.get('/api/session/').json()['role'], 'student')
        self.assertEqual(self.client.get('/api/admin/modules/students/').status_code, 401)
        self.client.post('/api/auth/logout/', data='{}', content_type='application/json')

        bad_admin_login = self.client.post(
            '/api/auth/login/',
            data=json.dumps({
                'role': 'admin', 'username': 'campus-admin', 'password': 'wrong-password',
            }),
            content_type='application/json',
        )
        self.assertEqual(bad_admin_login.status_code, 401)
        admin_login = self.client.post(
            '/api/auth/login/',
            data=json.dumps({
                'role': 'admin', 'username': 'campus-admin',
                'password': 'Admin-Password!2046',
            }),
            content_type='application/json',
        )
        self.assertEqual(admin_login.status_code, 200)
        self.assertEqual(self.client.get('/api/session/').json()['role'], 'admin')
        self.assertEqual(self.client.get('/api/student/modules/students/').status_code, 401)
        self.client.post('/api/auth/logout/', data='{}', content_type='application/json')
        self.assertFalse(self.client.get('/api/session/').json()['authenticated'])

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
            self.assertEqual(self.client.get(f'/api/student/modules/{slug}/').status_code, 200, slug)

        attendance_data = self.client.get('/api/student/modules/attendance/').json()
        self.assertEqual([row['subject_name'] for row in attendance_data['items']], ['Networks'])
        self.assertEqual([row['subject'] for row in attendance_data['history']], ['Networks'])
        results = self.client.get('/api/student/modules/exams/').json()['results']
        self.assertEqual([row['exam'] for row in results], ['Midterm'])
        library_data = self.client.get('/api/student/modules/library/').json()
        self.assertEqual([row['title'] for row in library_data['loans']], ['Avery Loan'])
        notices = self.client.get('/api/student/modules/notices/').json()['items']
        self.assertEqual([notice['title'] for notice in notices], ['Published Notice'])

        before = Attendance.objects.filter(student=self.student).count()
        denied = self.client.post(
            '/api/student/modules/attendance/', data='{}', content_type='application/json',
        )
        self.assertEqual(denied.status_code, 405)
        self.assertEqual(Attendance.objects.filter(student=self.student).count(), before)

    def test_event_registration_is_unique_and_student_can_edit_only_own_profile(self):
        event = CampusEvent.objects.create(
            title='Open Day', event_date=date.today() + timedelta(days=5),
            location='Main Hall', published=True, registration_open=True,
        )
        self.client.force_login(self.student_user)
        register_url = f'/api/student/modules/events/register/{event.pk}/'
        self.client.post(register_url, data='{}', content_type='application/json')
        self.client.post(register_url, data='{}', content_type='application/json')
        self.assertEqual(EventRegistration.objects.filter(student=self.student, event=event).count(), 1)

        response = self.client.post(
            '/api/student/modules/students/',
            data=json.dumps({
                'name': 'Avery Updated', 'email': 'avery-updated@example.invalid',
                'mobile': '5550101',
            }),
            content_type='application/json',
        )
        self.assertEqual(response.status_code, 200)
        self.student.refresh_from_db()
        self.assertEqual(self.student.name, 'Avery Updated')
        self.assertEqual(self.student_user.username, 'ROLL-100')

    def test_student_api_limits_profile_edits_and_event_registration_to_their_account(self):
        self.client.force_login(self.student_user)
        profile_response = self.client.get('/api/student/modules/students/')
        self.assertEqual(profile_response.status_code, 200)
        profile_data = profile_response.json()
        self.assertEqual(profile_data['profile']['values']['prn_number'], 'PRN-100')
        self.assertEqual(
            {field['name'] for field in profile_data['fields']},
            {'name', 'email', 'mobile'},
        )

        update_response = self.client.post('/api/student/modules/students/', json.dumps({
            'name': 'Avery Updated', 'email': 'updated@example.invalid',
            'mobile': '5550199', 'prn_number': 'PRN-ATTACK',
            'course': 'Changed Department', 'academic_year': '2099', 'division': 'Z',
        }), content_type='application/json')
        self.assertEqual(update_response.status_code, 200)
        self.student.refresh_from_db()
        self.assertEqual(self.student.name, 'Avery Updated')
        self.assertEqual(self.student.email, 'updated@example.invalid')
        self.assertEqual(self.student.mobile, '5550199')
        self.assertEqual(self.student.prn_number, 'PRN-100')
        self.assertEqual(self.student.course, 'Computing')
        self.assertEqual(self.student.academic_year, '2026')
        self.assertEqual(self.student.division, 'A')

        subject = Subject.objects.create(
            name='Student API Subject', code='ST-API-1', semester='1', academic_year='2026',
        )
        Attendance.objects.create(
            student=self.student, subject=subject, date=date.today(), status=Attendance.PRESENT,
        )
        Attendance.objects.create(
            student=self.other_student, subject=subject, date=date.today(), status=Attendance.ABSENT,
        )
        attendance_response = self.client.get('/api/student/modules/attendance/')
        self.assertEqual(attendance_response.status_code, 200)
        history = attendance_response.json()['history']
        self.assertEqual(len(history), 1)
        self.assertEqual(history[0]['subject_code'], 'ST-API-1')

        event = CampusEvent.objects.create(
            title='Student API Registration', event_date=date.today() + timedelta(days=4),
        )
        register_url = f'/api/student/modules/events/register/{event.pk}/'
        self.assertEqual(self.client.get(register_url).status_code, 403)
        self.assertFalse(EventRegistration.objects.filter(student=self.student, event=event).exists())
        self.assertEqual(self.client.post(
            register_url, data='{}', content_type='application/json',
        ).status_code, 200)
        self.assertTrue(EventRegistration.objects.filter(student=self.student, event=event).exists())
        self.assertEqual(self.client.get('/api/admin/overview/').status_code, 403)

    def test_api_student_and_admin_logins_receive_separate_roles(self):
        student_login = self.client.post(
            '/api/auth/login/',
            data=json.dumps({
                'role': 'student', 'name': 'Avery Student', 'student_id': 'ROLL-100',
                'password': 'Student-Password!2046',
            }),
            content_type='application/json',
        )
        self.assertEqual(student_login.status_code, 200)
        student_session = self.client.get('/api/session/').json()
        self.assertEqual(student_session['role'], 'student')
        self.assertEqual(student_session['profile']['values']['prn_number'], 'PRN-100')
        self.assertEqual(self.client.get('/api/admin/overview/').status_code, 403)

        self.client.post('/api/auth/logout/', data='{}', content_type='application/json')
        admin_login = self.client.post(
            '/api/auth/login/',
            data=json.dumps({
                'role': 'admin', 'username': 'campus-admin',
                'password': 'Admin-Password!2046',
            }),
            content_type='application/json',
        )
        self.assertEqual(admin_login.status_code, 200)
        admin_session = self.client.get('/api/session/').json()
        self.assertEqual(admin_session['role'], 'admin')
        self.assertIsNone(admin_session['profile'])
        self.assertEqual(self.client.get('/api/admin/overview/').status_code, 200)
        self.assertEqual(self.client.get('/api/student/modules/students/').status_code, 401)

    def test_all_six_module_apis_load_for_their_authorized_roles(self):
        modules = ['students', 'attendance', 'events', 'exams', 'library', 'notices']
        for role, user in [('student', self.student_user), ('admin', self.admin)]:
            self.client.force_login(user)
            for slug in modules:
                with self.subTest(role=role, module=slug):
                    response = self.client.get(f'/api/{role}/modules/{slug}/')
                    self.assertEqual(response.status_code, 200)
                    self.assertEqual(response.json()['module']['slug'], slug)

        self.client.force_login(self.student_user)
        self.assertEqual(self.client.get('/api/admin/modules/students/').status_code, 401)


@override_settings(ALLOWED_HOSTS=['localhost', 'testserver'])
class AdminModuleTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.admin = User.objects.create_superuser(
            username='module-admin', email='module-admin@example.invalid', password='Admin-Password!2046',
        )
        self.client = Client(HTTP_HOST='localhost')
        self.client.force_login(self.admin)

    def test_admin_spa_routes_load_real_module_apis(self):
        for slug in ['students', 'attendance', 'events', 'exams', 'library', 'notices']:
            with self.subTest(module=slug):
                page = self.client.get(f'/campus-admin/modules/{slug}/')
                self.assertEqual(page.status_code, 200)
                response = self.client.get(f'/api/admin/modules/{slug}/')
                self.assertEqual(response.status_code, 200)
                self.assertTrue(response.json()['can_create'])
        for slug in ['results', 'subjects']:
            self.assertEqual(self.client.get(f'/api/admin/modules/{slug}/').status_code, 404, slug)

    def test_unauthenticated_or_non_admin_clients_cannot_read_management_apis(self):
        user = get_user_model().objects.create_user(username='regular-user', password='Student-Password!2046')
        client = Client(HTTP_HOST='localhost')
        client.force_login(user)
        self.assertEqual(client.get('/campus-admin/dashboard/').status_code, 200)
        self.assertEqual(client.get('/campus-admin/modules/students/').status_code, 200)
        self.assertEqual(client.get('/api/admin/overview/').status_code, 401)
        self.assertEqual(client.get('/api/admin/modules/students/').status_code, 401)

    def test_admin_api_manages_student_records_by_unique_record_id(self):
        first_payload = {
            'name': 'Casey North', 'student_id': 'SHARED-ROLL', 'prn_number': 'UNIQUE-PRN-1',
            'email': 'casey@example.invalid', 'mobile': '5550301', 'course': 'Computing',
            'academic_year': '2026', 'division': 'A',
        }
        second_payload = {
            **first_payload, 'name': 'Casey South', 'prn_number': 'UNIQUE-PRN-2',
            'email': 'south@example.invalid', 'division': 'B',
        }
        first_response = self.client.post(
            '/api/admin/modules/students/', json.dumps(first_payload), content_type='application/json',
        )
        second_response = self.client.post(
            '/api/admin/modules/students/', json.dumps(second_payload), content_type='application/json',
        )
        self.assertEqual(first_response.status_code, 200)
        self.assertEqual(second_response.status_code, 200)

        first = Student.objects.get(prn_number='UNIQUE-PRN-1')
        second = Student.objects.get(prn_number='UNIQUE-PRN-2')
        self.assertEqual(first.student_id, second.student_id)
        self.assertNotEqual(first.pk, second.pk)
        self.assertIsNone(first.user)

        rows_response = self.client.get('/api/admin/modules/students/')
        self.assertTrue(rows_response.json()['can_create'])
        listed = rows_response.json()['items']
        self.assertEqual([row['id'] for row in listed], [second.pk, first.pk])
        self.assertEqual(listed[0]['values']['prn_number'], 'UNIQUE-PRN-2')
        searched = self.client.get('/api/admin/modules/students/?q=UNIQUE-PRN-1').json()['items']
        self.assertEqual([row['id'] for row in searched], [first.pk])
        edit_response = self.client.put(
            f'/api/admin/modules/students/{first.pk}/',
            data=json.dumps({**first_payload, 'mobile': '5550999'}),
            content_type='application/json',
        )
        self.assertEqual(edit_response.status_code, 200)
        first.refresh_from_db()
        self.assertEqual(first.mobile, '5550999')
        updated_row = next(
            row for row in self.client.get('/api/admin/modules/students/').json()['items']
            if row['id'] == first.pk
        )
        self.assertEqual(updated_row['values']['mobile'], '5550999')

        delete_response = self.client.delete(f'/api/admin/modules/students/{first.pk}/')
        self.assertEqual(delete_response.status_code, 200)
        self.assertFalse(Student.objects.filter(pk=first.pk).exists())
        self.assertTrue(Student.objects.filter(pk=second.pk).exists())
        remaining = self.client.get('/api/admin/modules/students/').json()['items']
        self.assertEqual([row['id'] for row in remaining], [second.pk])

    def test_admin_student_api_requires_unique_student_id_and_allows_shared_rolls(self):
        payload = {
            'name': 'Jordan Lee', 'student_id': 'ROLL-55', 'prn_number': '',
            'email': 'jordan@example.invalid', 'mobile': '5550401', 'course': 'Computing',
            'academic_year': '2026', 'division': 'A',
        }
        missing_id = self.client.post(
            '/api/admin/modules/students/', json.dumps(payload), content_type='application/json',
        )
        self.assertEqual(missing_id.status_code, 400)
        self.assertIn('prn_number', missing_id.json()['errors'])

        first_payload = {**payload, 'prn_number': 'JORDAN-PRN-A'}
        first_response = self.client.post(
            '/api/admin/modules/students/', json.dumps(first_payload), content_type='application/json',
        )
        second_payload = {**first_payload, 'prn_number': 'JORDAN-PRN-B', 'division': 'B'}
        second_response = self.client.post(
            '/api/admin/modules/students/', json.dumps(second_payload), content_type='application/json',
        )
        self.assertEqual(first_response.status_code, 200)
        self.assertEqual(second_response.status_code, 200)
        self.assertEqual(Student.objects.filter(student_id='ROLL-55').count(), 2)
        duplicate_id = self.client.post(
            '/api/admin/modules/students/',
            data=json.dumps({**payload, 'prn_number': 'jordan-prn-a', 'division': 'C'}),
            content_type='application/json',
        )
        self.assertEqual(duplicate_id.status_code, 400)
        self.assertIn('prn_number', duplicate_id.json()['errors'])

    def test_admin_attendance_api_rejects_duplicate_and_supports_update_delete(self):
        student = Student.objects.create(
            name='Attendance Student', student_id='ATT-55', prn_number='ATT-PRN-55',
            course='Computing', academic_year='2026', division='A',
        )
        subject = Subject.objects.create(
            name='Attendance Subject', code='ATT-101', semester='1', academic_year='2026',
        )
        payload = {
            'student': student.pk, 'subject': subject.pk, 'date': date.today().isoformat(),
            'lecture_number': 1, 'status': Attendance.PRESENT,
        }
        create = self.client.post(
            '/api/admin/modules/attendance/', json.dumps(payload), content_type='application/json',
        )
        self.assertEqual(create.status_code, 200)
        record = Attendance.objects.get(student=student, subject=subject)

        duplicate = self.client.post(
            '/api/admin/modules/attendance/', json.dumps(payload), content_type='application/json',
        )
        self.assertEqual(duplicate.status_code, 400)
        self.assertTrue(duplicate.json()['errors'])

        update = self.client.put(
            f'/api/admin/modules/attendance/{record.pk}/',
            data=json.dumps({**payload, 'status': Attendance.ABSENT}),
            content_type='application/json',
        )
        self.assertEqual(update.status_code, 200)
        record.refresh_from_db()
        self.assertEqual(record.status, Attendance.ABSENT)

        summary = self.client.get('/api/admin/modules/attendance/').json()
        self.assertEqual(summary['summary_items'][0]['percentage'], 0)
        delete = self.client.delete(f'/api/admin/modules/attendance/{record.pk}/')
        self.assertEqual(delete.status_code, 200)
        self.assertFalse(Attendance.objects.filter(pk=record.pk).exists())

    def test_admin_event_api_persists_details_and_manages_registrations(self):
        student_user = get_user_model().objects.create_user(
            username='event-student', password='Student-Password!2046',
        )
        student = Student.objects.create(
            user=student_user,
            name='Event Student', student_id='EVT-55', prn_number='EVT-PRN-55',
            academic_year='2026', division='A',
        )
        other_user = get_user_model().objects.create_user(
            username='event-student-two', password='Student-Password!2046',
        )
        other_student = Student.objects.create(
            user=other_user, name='Second Event Student', student_id='EVT-56',
            prn_number='EVT-PRN-56',
        )
        event_payload = {
            'title': 'Campus Showcase', 'category': 'Academic',
            'event_date': (date.today() + timedelta(days=10)).isoformat(),
            'event_time': '10:30', 'end_time': '12:00', 'location': 'Main Hall',
            'description': 'Student projects and demonstrations.',
            'organizer': 'Computing Department',
            'faculty_coordinator': 'Dr. Morgan',
            'registration_deadline': (date.today() + timedelta(days=5)).isoformat(),
            'max_participants': 1,
            'registration_open': True, 'published': True,
        }
        created = self.client.post(
            '/api/admin/modules/events/', json.dumps(event_payload), content_type='application/json',
        )
        self.assertEqual(created.status_code, 200)
        event = CampusEvent.objects.get(title='Campus Showcase')
        event.refresh_from_db()
        self.assertEqual(event.category, 'Academic')
        self.assertEqual(event.organizer, 'Computing Department')
        self.assertEqual(event.end_time.strftime('%H:%M'), '12:00')
        self.assertEqual(event.faculty_coordinator, 'Dr. Morgan')
        self.assertEqual(event.max_participants, 1)

        updated_payload = {**event_payload, 'organizer': 'Updated Organizer'}
        updated = self.client.put(
            f'/api/admin/modules/events/{event.pk}/',
            data=json.dumps(updated_payload), content_type='application/json',
        )
        self.assertEqual(updated.status_code, 200)
        event.refresh_from_db()
        self.assertEqual(event.organizer, 'Updated Organizer')
        event_row = next(
            row for row in self.client.get('/api/admin/modules/events/').json()['items']
            if row['id'] == event.pk
        )
        self.assertEqual(event_row['display']['event_status'], 'Upcoming')
        self.assertEqual(event_row['display']['registered_participants'], 0)
        detail = self.client.get(f'/api/admin/modules/events/detail/{event.pk}/')
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.json()['faculty_coordinator'], 'Dr. Morgan')

        invalid = self.client.post(
            '/api/admin/modules/events/',
            json.dumps({**event_payload, 'title': 'Invalid Deadline',
                        'registration_deadline': (date.today() + timedelta(days=11)).isoformat()}),
            content_type='application/json',
        )
        self.assertEqual(invalid.status_code, 400)
        self.assertIn('registration_deadline', invalid.json()['errors'])

        EventRegistration.objects.create(student=student, event=event)
        registrations = self.client.get(f'/api/admin/modules/events/registrations/{event.pk}/')
        self.assertEqual(registrations.status_code, 200)
        registration_id = registrations.json()['registrations'][0]['id']
        removed = self.client.post(
            f'/api/admin/modules/events/delete-registration/{registration_id}/',
            data='{}', content_type='application/json',
        )
        self.assertEqual(removed.status_code, 200)
        self.assertFalse(EventRegistration.objects.filter(pk=registration_id).exists())
        self.client.force_login(student_user)
        register_url = f'/api/student/modules/events/register/{event.pk}/'
        registered = self.client.post(register_url, data='{}', content_type='application/json')
        self.assertEqual(registered.status_code, 200)
        self.assertTrue(EventRegistration.objects.filter(student=student, event=event).exists())
        self.client.force_login(other_user)
        full = self.client.post(register_url, data='{}', content_type='application/json')
        self.assertEqual(full.status_code, 400)
        self.assertIn('participant limit', full.json()['error'])

        expired_event = CampusEvent.objects.create(
            title='Closed Registration', category='Academic',
            event_date=date.today() + timedelta(days=10),
            registration_deadline=date.today() - timedelta(days=1),
            registration_open=True, published=True,
        )
        self.client.force_login(student_user)
        student_events = self.client.get('/api/student/modules/events/').json()
        closed = next(item for item in student_events['items'] if item['id'] == expired_event.pk)
        self.assertFalse(closed['registration_open'])
        denied = self.client.post(
            f'/api/student/modules/events/register/{expired_event.pk}/',
            data='{}', content_type='application/json',
        )
        self.assertEqual(denied.status_code, 400)
        self.client.force_login(self.admin)
        deleted = self.client.delete(f'/api/admin/modules/events/{event.pk}/')
        self.assertEqual(deleted.status_code, 200)
        self.assertFalse(CampusEvent.objects.filter(pk=event.pk).exists())
        self.assertFalse(EventRegistration.objects.filter(event=event).exists())

    def test_admin_library_api_manages_catalogue_and_loan_copies(self):
        student = Student.objects.create(
            name='Library Student', student_id='LIB-55', prn_number='LIB-PRN-55',
        )
        payload = {
            'book_id': 'LIB-BOOK-55', 'title': 'Systems Handbook', 'author': 'A. Writer',
            'category': 'Computing', 'isbn': '9780000000055', 'publisher': 'Campus Press',
            'publication_year': 2024, 'shelf_number': 'A-12', 'total_copies': 2,
        }
        created = self.client.post(
            '/api/admin/modules/library/', json.dumps(payload), content_type='application/json',
        )
        self.assertEqual(created.status_code, 200)
        book = LibraryBook.objects.get(book_id='LIB-BOOK-55')
        self.assertEqual(book.category, 'Computing')
        self.assertEqual(book.isbn, '9780000000055')
        self.assertEqual(book.publisher, 'Campus Press')
        self.assertEqual(book.publication_year, 2024)
        self.assertEqual(book.shelf_number, 'A-12')
        self.assertEqual(book.available_copies, 2)

        issue = self.client.post(
            '/api/admin/modules/library/issue/',
            data=json.dumps({
                'student': student.pk, 'book': book.pk,
                'issued_date': date.today().isoformat(),
                'due_date': (date.today() + timedelta(days=14)).isoformat(),
            }),
            content_type='application/json',
        )
        self.assertEqual(issue.status_code, 200)
        loan = LibraryRecord.objects.get(student=student, book=book)
        book.refresh_from_db()
        self.assertEqual(book.available_copies, 1)
        loan_row = self.client.get('/api/admin/modules/library/').json()['loans'][0]
        self.assertEqual(loan_row['student_id'], 'LIB-PRN-55')
        self.assertEqual(loan_row['book_id'], 'LIB-BOOK-55')
        self.assertEqual(loan_row['status'], 'Issued')
        listed_book = self.client.get('/api/admin/modules/library/').json()['items'][0]
        self.assertEqual(listed_book['display']['book_status'], 'Available')

        returned = self.client.post(
            f'/api/admin/modules/library/return/{loan.pk}/',
            data='{}', content_type='application/json',
        )
        self.assertEqual(returned.status_code, 200)
        loan.refresh_from_db()
        book.refresh_from_db()
        self.assertTrue(loan.returned)
        self.assertEqual(book.available_copies, 2)
        loan.refresh_from_db()
        self.assertEqual(loan.returned_date, date.today())

        update = self.client.put(
            f'/api/admin/modules/library/{book.pk}/',
            data=json.dumps({**payload, 'total_copies': 3}),
            content_type='application/json',
        )
        self.assertEqual(update.status_code, 200)
        book.refresh_from_db()
        self.assertEqual(book.total_copies, 3)
        self.assertEqual(book.available_copies, 3)
        listed = self.client.get('/api/admin/modules/library/').json()
        self.assertEqual(listed['items'][0]['values']['isbn'], '9780000000055')
        self.assertEqual(listed['items'][0]['values']['available_copies'], 3)

        deleted = self.client.delete(f'/api/admin/modules/library/{book.pk}/')
        self.assertEqual(deleted.status_code, 200)
        self.assertFalse(LibraryBook.objects.filter(pk=book.pk).exists())
        loan.refresh_from_db()
        self.assertIsNone(loan.book_id)

    def test_exam_results_return_configured_grades_in_admin_and_student_apis(self):
        student_user = get_user_model().objects.create_user(
            username='grade-student', password='Student-Password!2046',
        )
        student = Student.objects.create(
            user=student_user, name='Grade Student', student_id='GRADE-55',
            prn_number='GRADE-PRN-55',
        )
        subject = Subject.objects.create(
            name='Grade Subject', code='GRADE-101', semester='1', academic_year='2026',
        )
        subject_payload = {
            'name': 'Elective Subject', 'code': 'ELECT-101',
            'semester': '2', 'academic_year': '2026',
        }
        subject_create = self.client.post(
            '/api/admin/modules/exams/subjects/',
            data=json.dumps(subject_payload), content_type='application/json',
        )
        self.assertEqual(subject_create.status_code, 200)
        elective = Subject.objects.get(code='ELECT-101')
        subject_update = self.client.put(
            f'/api/admin/modules/exams/{elective.pk}/?resource=subjects',
            data=json.dumps({**subject_payload, 'name': 'Updated Elective'}),
            content_type='application/json',
        )
        self.assertEqual(subject_update.status_code, 200)
        elective.refresh_from_db()
        self.assertEqual(elective.name, 'Updated Elective')
        subject_delete = self.client.delete(
            f'/api/admin/modules/exams/{elective.pk}/?resource=subjects',
        )
        self.assertEqual(subject_delete.status_code, 200)
        self.assertFalse(Subject.objects.filter(pk=elective.pk).exists())

        for marks, expected in [
            ('90', 'A'), ('89.99', 'B'), ('80', 'B'), ('79.99', 'C'),
            ('70', 'C'), ('69.99', 'D'), ('60', 'D'), ('59.99', 'F'),
        ]:
            with self.subTest(marks=marks):
                result = ExamResult(
                    marks_obtained=Decimal(marks), max_marks=Decimal('100'),
                )
                self.assertEqual(result.grade, expected)

        payload = {
            'student': student.pk, 'exam_name': 'Grade Test', 'subject': subject.pk,
            'exam_type': 'Midterm', 'academic_year': '2026',
            'semester': '1', 'marks_obtained': '89.99', 'max_marks': '100',
            'result_date': date.today().isoformat(), 'published': True,
        }
        created = self.client.post(
            '/api/admin/modules/exams/results/',
            data=json.dumps(payload), content_type='application/json',
        )
        self.assertEqual(created.status_code, 200)
        result = ExamResult.objects.get(student=student, exam_name='Grade Test')
        admin_rows = self.client.get('/api/admin/modules/exams/').json()['result_items']
        admin_result = next(row for row in admin_rows if row['id'] == result.pk)
        self.assertEqual(admin_result['values']['grade'], 'B')

        update = self.client.put(
            f'/api/admin/modules/exams/{result.pk}/?resource=results',
            data=json.dumps({**payload, 'marks_obtained': '90'}),
            content_type='application/json',
        )
        self.assertEqual(update.status_code, 200)
        result.refresh_from_db()
        self.assertEqual(result.grade, 'A')

        ExamResult.objects.create(
            student=student, exam_name='Unpublished', subject=subject, semester='1',
            marks_obtained=50, max_marks=100, result_date=date.today(), published=False,
        )
        self.client.force_login(student_user)
        student_results = self.client.get('/api/student/modules/exams/').json()['results']
        self.assertEqual(len(student_results), 1)
        self.assertEqual(student_results[0]['grade'], 'A')
        self.assertEqual(student_results[0]['exam'], 'Grade Test')
        self.assertEqual(student_results[0]['exam_type'], 'Midterm')
        self.assertEqual(student_results[0]['academic_year'], '2026')

    def test_admin_exam_schedule_crud_and_student_published_visibility(self):
        student_user = get_user_model().objects.create_user(
            username='schedule-student', password='Student-Password!2046',
        )
        student = Student.objects.create(
            user=student_user, name='Schedule Student', student_id='SCH-55',
            prn_number='SCH-PRN-55',
        )
        subject = Subject.objects.create(
            name='Schedule Subject', code='SCH-101', semester='2', academic_year='2026',
        )
        payload = {
            'exam_name': 'Semester Assessment', 'exam_type': 'Final',
            'academic_year': '2026-2027', 'semester': '2', 'subject': subject.pk,
            'exam_date': (date.today() + timedelta(days=20)).isoformat(),
            'exam_time': '09:30', 'venue': 'Examination Hall',
            'max_marks': '80', 'published': False,
        }
        created = self.client.post(
            '/api/admin/modules/exams/', json.dumps(payload), content_type='application/json',
        )
        self.assertEqual(created.status_code, 200)
        schedule = ExamSchedule.objects.get(exam_name='Semester Assessment')
        self.assertEqual(schedule.max_marks, Decimal('80'))
        self.assertEqual(self.client.get('/api/admin/overview/').json()['metrics']['exams'], 1)

        listed = self.client.get('/api/admin/modules/exams/').json()['items']
        self.assertEqual(listed[0]['values']['exam_type'], 'Final')
        self.assertEqual(listed[0]['values']['academic_year'], '2026-2027')

        invalid = self.client.post(
            '/api/admin/modules/exams/',
            data=json.dumps({**payload, 'exam_name': 'Invalid Exam', 'max_marks': '0'}),
            content_type='application/json',
        )
        self.assertEqual(invalid.status_code, 400)
        self.assertIn('max_marks', invalid.json()['errors'])

        self.client.force_login(student_user)
        self.assertEqual(self.client.get('/api/student/modules/exams/').json()['schedules'], [])
        self.client.force_login(self.admin)
        updated = self.client.put(
            f'/api/admin/modules/exams/{schedule.pk}/',
            data=json.dumps({**payload, 'published': True, 'max_marks': '100'}),
            content_type='application/json',
        )
        self.assertEqual(updated.status_code, 200)
        schedule.refresh_from_db()
        self.assertEqual(schedule.max_marks, Decimal('100'))
        self.client.force_login(student_user)
        student_schedules = self.client.get('/api/student/modules/exams/').json()['schedules']
        self.assertEqual(len(student_schedules), 1)
        self.assertEqual(student_schedules[0]['exam_name'], 'Semester Assessment')
        self.assertEqual(student_schedules[0]['academic_year'], '2026-2027')

        self.client.force_login(self.admin)
        deleted = self.client.delete(f'/api/admin/modules/exams/{schedule.pk}/')
        self.assertEqual(deleted.status_code, 200)
        self.assertFalse(ExamSchedule.objects.filter(pk=schedule.pk).exists())

    def test_admin_notice_api_supports_create_update_and_delete(self):
        notice_payload = {
            'title': 'Library Hours', 'message': 'The library closes at 6 PM.',
            'posted_at': timezone.now().strftime('%Y-%m-%dT%H:%M'),
            'audience': 'students', 'is_important': False, 'is_published': True,
        }
        created = self.client.post(
            '/api/admin/modules/notices/',
            data=json.dumps(notice_payload), content_type='application/json',
        )
        self.assertEqual(created.status_code, 200)
        notice = Notice.objects.get(title='Library Hours')

        updated = self.client.put(
            f'/api/admin/modules/notices/{notice.pk}/',
            data=json.dumps({**notice_payload, 'title': 'Updated Library Hours'}),
            content_type='application/json',
        )
        self.assertEqual(updated.status_code, 200)
        notice.refresh_from_db()
        self.assertEqual(notice.title, 'Updated Library Hours')
        self.assertEqual(self.client.get('/api/admin/modules/notices/').json()['items'][0]['values']['title'],
                         'Updated Library Hours')

        deleted = self.client.delete(f'/api/admin/modules/notices/{notice.pk}/')
        self.assertEqual(deleted.status_code, 200)
        self.assertFalse(Notice.objects.filter(pk=notice.pk).exists())

    def test_admin_api_management_endpoints_reject_student_role(self):
        student_user = get_user_model().objects.create_user(
            username='restricted-student', password='Student-Password!2046',
        )
        student = Student.objects.create(
            user=student_user, name='Restricted Student', student_id='REST-55',
            prn_number='REST-PRN-55',
        )
        self.client.force_login(student_user)
        self.assertEqual(self.client.get('/api/admin/modules/students/').status_code, 401)
        self.assertEqual(self.client.post(
            '/api/admin/modules/students/',
            data=json.dumps({'name': 'Forbidden', 'student_id': 'REST-56', 'prn_number': 'REST-PRN-56'}),
            content_type='application/json',
        ).status_code, 401)
        self.assertEqual(self.client.put(
            f'/api/admin/modules/students/{student.pk}/',
            data=json.dumps({'name': 'Changed', 'student_id': 'REST-55', 'prn_number': 'REST-PRN-55'}),
            content_type='application/json',
        ).status_code, 401)
        self.assertEqual(self.client.delete(
            f'/api/admin/modules/students/{student.pk}/',
        ).status_code, 401)
        self.assertEqual(self.client.post(
            '/api/admin/modules/exams/results/',
            data='{}', content_type='application/json',
        ).status_code, 401)
        self.assertEqual(self.client.get('/api/admin/overview/').status_code, 403)

    def test_admin_overview_uses_saved_records_and_denies_students(self):
        student_user = get_user_model().objects.create_user(
            username='overview-student', password='Student-Password!2046',
        )
        student = Student.objects.create(
            user=student_user, name='Overview Student', student_id='OV-100',
            prn_number='OV-PRN-100',
        )
        subject = Subject.objects.create(
            name='Overview Subject', code='OV-101', semester='1', academic_year='2026',
        )
        Attendance.objects.create(
            student=student, subject=subject, date=date.today(), status=Attendance.PRESENT,
        )
        event = CampusEvent.objects.create(
            title='Overview Event', event_date=date.today() + timedelta(days=3),
        )
        book = LibraryBook.objects.create(
            book_id='OV-BOOK', title='Overview Book', author='A. Writer',
            total_copies=3, available_copies=2,
        )
        LibraryRecord.objects.create(
            student=student, book=book, book_title=book.title, author=book.author,
            issued_date=date.today(), due_date=date.today() + timedelta(days=7),
        )
        ExamSchedule.objects.create(
            semester='1', subject=subject, exam_date=date.today() + timedelta(days=9),
            exam_time='09:00', venue='Hall A',
        )
        response = self.client.get('/api/admin/overview/')
        self.assertEqual(response.status_code, 200)
        metrics = response.json()['metrics']
        self.assertEqual(metrics['students'], 1)
        self.assertEqual(metrics['books'], 3)
        self.assertEqual(metrics['available_books'], 2)
        self.assertEqual(metrics['issued_books'], 1)
        self.assertEqual(metrics['events'], 1)
        self.assertEqual(metrics['upcoming_events'], 1)
        self.assertEqual(metrics['attendance_percentage'], 100)
        self.assertEqual(metrics['upcoming_exams'], 1)
        attendance_records = self.client.get('/api/admin/modules/attendance/').json()
        self.assertEqual(attendance_records['summary_items'][0]['total_lectures'], 1)
        self.assertEqual(attendance_records['summary_items'][0]['attended_lectures'], 1)
        event_records = self.client.get('/api/admin/modules/events/').json()['items']
        self.assertEqual(event_records[0]['display']['participants'], 0)
        self.assertEqual(event_records[0]['display']['event_status'], 'Upcoming')

        Attendance.objects.create(
            student=student, subject=subject, date=date.today() + timedelta(days=1),
            status=Attendance.ABSENT,
        )
        ExamResult.objects.create(
            student=student, exam_name='Overview Result', subject=subject, semester='1',
            marks_obtained=90, max_marks=100, result_date=date.today(), published=True,
        )
        refreshed = self.client.get('/api/admin/overview/').json()
        self.assertEqual(refreshed['metrics']['attendance_percentage'], 50)
        self.assertEqual(refreshed['metrics']['published_results'], 1)
        self.assertTrue(any('Overview Result' in item['description'] for item in refreshed['recent_activity']))

        self.client.force_login(student_user)
        self.assertEqual(self.client.get('/api/admin/overview/').status_code, 403)

    def test_api_hardening_and_public_highlights(self):
        self.assertEqual(self.client.get('/student/profile/').status_code, 200)
        self.assertEqual(self.client.get('/campus-admin/reports/').status_code, 200)

        malformed = self.client.post(
            '/api/auth/login/', data='{bad-json', content_type='application/json',
        )
        self.assertEqual(malformed.status_code, 400)

        inactive_user = get_user_model().objects.create_user(
            username='inactive-student', password='Student-Password!2046', is_active=False,
        )
        Student.objects.create(
            user=inactive_user, name='Inactive Student', student_id='INACT-1', prn_number='INACT-PRN-1',
        )
        inactive_login = self.client.post(
            '/api/auth/login/',
            data=json.dumps({
                'role': 'student', 'name': 'Inactive Student',
                'student_id': 'INACT-1', 'password': 'Student-Password!2046',
            }),
            content_type='application/json',
        )
        self.assertEqual(inactive_login.status_code, 401)

        student = Student.objects.create(
            name='Loan Guard Student', student_id='LG-1', prn_number='LG-PRN-1',
        )
        book = LibraryBook.objects.create(
            book_id='LG-BOOK-1', title='Protected Book', author='Author', total_copies=1, available_copies=0,
        )
        loan = LibraryRecord.objects.create(
            student=student, book=book, book_title=book.title, author=book.author,
            issued_date=date.today(), due_date=date.today() + timedelta(days=7), returned=False,
        )
        self.assertEqual(self.client.get(f'/api/admin/modules/library/return/{loan.pk}/').status_code, 405)
        self.assertEqual(self.client.get('/api/admin/modules/exams/results/').status_code, 405)
        blocked_delete = self.client.delete(f'/api/admin/modules/library/{book.pk}/')
        self.assertEqual(blocked_delete.status_code, 400)

        CampusEvent.objects.create(
            title='Public Campus Summit', event_date=date.today() + timedelta(days=3), published=True,
        )
        CampusEvent.objects.create(
            title='Hidden Draft Event', event_date=date.today() + timedelta(days=3), published=False,
        )
        Notice.objects.create(title='Public Notice', message='Open to all.', audience='all', is_published=True)
        Notice.objects.create(title='Student Only Notice', message='Private.', audience='students', is_published=True)

        self.client.logout()
        highlights = self.client.get('/api/public/highlights/')
        self.assertEqual(highlights.status_code, 200)
        payload = highlights.json()
        self.assertEqual([item['title'] for item in payload['events']], ['Public Campus Summit'])
        self.assertEqual([item['title'] for item in payload['notices']], ['Public Notice'])
        self.assertEqual(payload['stats']['students'], 2)
