"""JSON endpoints used by the React campus portal."""
import json
from datetime import datetime
from decimal import Decimal

from django import forms
from django.contrib.auth import authenticate, login, logout
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.db.models import Count, F, Q, Sum
from django.forms import modelform_factory
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.http import require_http_methods

from . import views
from .forms import (
    ExamResultForm, LibraryIssueForm, StudentAdminForm, StudentProfileForm,
    StudentRegistrationForm,
)
from .modules import ADMIN_DASHBOARD_MODULES, MODULES, STUDENT_DASHBOARD_MODULES
from .models import (Attendance, CampusEvent, EventRegistration, ExamResult, ExamSchedule,
                     LibraryBook, LibraryRecord, Notice, Student, Subject)


def _json_error(message, status=400, errors=None):
    payload = {'error': message}
    if errors:
        payload['errors'] = errors
    return JsonResponse(payload, status=status)


def _persist_form(form):
    try:
        with transaction.atomic():
            form.save()
    except IntegrityError:
        return _json_error('A record with a conflicting unique value already exists.', status=409)
    return None


def _role(user):
    if views._is_admin(user):
        return 'admin'
    if views._is_student(user):
        return 'student'
    return None


def _field_schema(form):
    if isinstance(form, type):
        form = form()
    fields = []
    for name, field in form.fields.items():
        widget = field.widget
        kind = 'select' if isinstance(widget, forms.Select) else 'textarea' if isinstance(widget, forms.Textarea) else 'text'
        if isinstance(widget, forms.DateInput):
            kind = 'date'
        elif isinstance(widget, forms.TimeInput):
            kind = 'time'
        elif isinstance(widget, forms.DateTimeInput):
            kind = 'datetime-local'
        elif isinstance(widget, forms.NumberInput):
            kind = 'number'
        elif isinstance(widget, forms.CheckboxInput):
            kind = 'checkbox'
        choices = [{'value': str(value), 'label': str(label)} for value, label in field.choices] if kind == 'select' else []
        fields.append({'name': name, 'label': str(field.label or name.replace('_', ' ').title()),
                       'required': field.required, 'type': kind, 'choices': choices,
                       'help_text': str(field.help_text or '')})
    return fields


def _row(obj, fields, role='admin'):
    values = {}; display = {}
    for name in fields:
        value = getattr(obj, name)
        if hasattr(value, 'pk'):
            values[name] = value.pk
            display[name] = str(value)
        elif isinstance(value, datetime):
            values[name] = timezone.localtime(value).strftime('%Y-%m-%dT%H:%M')
        elif hasattr(value, 'isoformat'):
            values[name] = value.isoformat()
        elif isinstance(value, Decimal):
            values[name] = str(value)
        else:
            values[name] = value
    return {'id': obj.pk, 'values': values, 'display': display, 'label': str(obj)}


def _module_form(module, instance=None):
    return views._module_form(module)


def _data_for_module(request, role, slug):
    module = {**MODULES[slug], 'slug': slug}
    profile = views._student_profile(request.user) if role == 'student' else None
    if role == 'student':
        if slug == 'students':
            return {'module': _module_info(module, role), 'profile': _row(profile, [
                        'name','student_id','prn_number','email','mobile','course',
                        'academic_year','year','division','admission_date','address',
                    ]),
                    'profile_completion': profile.profile_completion, 'fields': _field_schema(StudentProfileForm(instance=profile))}
        if slug == 'attendance':
            grouped = Attendance.objects.filter(student=profile).values('subject__name','subject__code').annotate(
                total=Count('id'), present=Count('id', filter=Q(status=Attendance.PRESENT)),
            ).order_by('subject__name')
            items = [{'subject': f"{g['subject__name']} ({g['subject__code']})",
                      'subject_name': g['subject__name'], 'subject_code': g['subject__code'],
                      'total': g['total'], 'present': g['present'],
                      'absent': g['total']-g['present'], 'percentage': round(g['present']*100/g['total'],1) if g['total'] else 0} for g in grouped]
            total = sum(item['total'] for item in items); present = sum(item['present'] for item in items)
            history = Attendance.objects.filter(student=profile).select_related('subject')
            return {'module': _module_info(module, role), 'items': items,
                    'history': [{'id': item.pk, 'date': item.date.isoformat(),
                                 'subject': item.subject.name, 'subject_code': item.subject.code,
                                 'lecture': item.lecture_number, 'status': item.status}
                                for item in history],
                    'overall': round(present*100/total,1) if total else 0}
        if slug == 'events':
            registered = set(EventRegistration.objects.filter(student=profile).values_list('event_id', flat=True))
            today = timezone.localdate()
            items = CampusEvent.objects.filter(published=True).annotate(
                participant_count=Count('registrations'),
            )
            return {'module': _module_info(module, role), 'items': [
                    {'id': e.pk, 'title': e.title, 'category': e.category,
                     'date': e.event_date.isoformat(),
                     'time': e.event_time.isoformat() if e.event_time else '',
                     'end_time': e.end_time.isoformat() if e.end_time else '',
                     'location': e.location, 'description': e.description, 'organizer': e.organizer,
                     'faculty_coordinator': e.faculty_coordinator,
                     'registration_deadline': e.registration_deadline.isoformat() if e.registration_deadline else '',
                     'max_participants': e.max_participants,
                     'registered_participants': e.participant_count,
                     'event_status': e.status,
                     'registration_open': (
                         e.registration_open and e.status != 'Completed' and e.event_date >= today
                         and (not e.registration_deadline or e.registration_deadline >= today)
                         and (e.max_participants is None or e.participant_count < e.max_participants
                              or e.pk in registered)
                     ),
                 'registered': e.pk in registered} for e in items]}
        if slug == 'exams':
            schedules = ExamSchedule.objects.filter(published=True).select_related('subject')
            results = ExamResult.objects.filter(student=profile, published=True).select_related('subject')
            return {'module': _module_info(module, role), 'schedules': [
                {'id': x.pk, 'exam_name': x.exam_name, 'exam_type': x.exam_type,
                 'academic_year': x.academic_year, 'semester': x.semester,
                 'subject': x.subject.name, 'subject_code': x.subject.code,
                 'date': x.exam_date.isoformat(), 'time': x.exam_time.isoformat(),
                 'venue': x.venue, 'max_marks': str(x.max_marks)} for x in schedules],
                'results': [{'exam': x.exam_name, 'exam_type': x.exam_type,
                             'academic_year': x.academic_year, 'semester': x.semester,
                             'subject': x.subject.name,
                             'marks': str(x.marks_obtained), 'max_marks': str(x.max_marks),
                             'percentage': str(x.percentage), 'grade': x.grade,
                             'date': x.result_date.isoformat()} for x in results]}
        if slug == 'library':
            return {'module': _module_info(module, role), 'books': [
                {'id': b.pk, 'book_id': b.book_id, 'title': b.title, 'author': b.author,
                 'category': b.category, 'isbn': b.isbn, 'publisher': b.publisher,
                 'publication_year': b.publication_year, 'shelf_number': b.shelf_number,
                 'status': b.status,
                 'available': b.available_copies, 'total': b.total_copies} for b in LibraryBook.objects.all()],
                'loans': [{
                    'id': x.pk, 'student_id': x.student.prn_number or str(x.student_id),
                    'student': x.student.name,
                    'book_id': x.book.book_id if x.book else '',
                    'title': x.book_title, 'author': x.author,
                    'issued': x.issued_date.isoformat(), 'due': x.due_date.isoformat(),
                    'return_date': x.returned_date.isoformat() if x.returned_date else '',
                    'status': 'Returned' if x.returned else 'Issued',
                    'returned': x.returned,
                } for x in LibraryRecord.objects.filter(student=profile).select_related('student', 'book')]}
        notices = Notice.objects.filter(is_published=True, audience__in=['all','students'])
        return {'module': _module_info(module, role), 'items': [
            {'id': n.pk, 'title': n.title, 'message': n.message, 'date': timezone.localtime(n.posted_at).date().isoformat(), 'important': n.is_important} for n in notices]}

    queryset = module['model'].objects.all()
    if slug == 'students':
        queryset = Student.objects.order_by('-pk')
        query = request.GET.get('q', '').strip()
        if query:
            queryset = queryset.filter(Q(name__icontains=query)|Q(student_id__icontains=query)|Q(prn_number__icontains=query))
    elif slug == 'attendance':
        queryset = Attendance.objects.select_related('student', 'subject').all()
    elif slug == 'events':
        queryset = CampusEvent.objects.annotate(participant_count=Count('registrations')).all()
    elif slug == 'exams':
        queryset = ExamSchedule.objects.select_related('subject').all()
    fields = module['fields']
    form = _module_form(module)
    info = _module_info(module, role)
    rows_list = list(queryset)
    payload = {'module': info, 'items': [_row(obj, fields) for obj in rows_list],
               'fields': _field_schema(form), 'can_create': role == 'admin'}
    if slug == 'attendance':
        for item, record in zip(payload['items'], rows_list):
            item['display'].update({
                'student_name': record.student.name,
                'student_roll_number': record.student.student_id,
                'student_id': record.student.prn_number or str(record.student.pk),
                'division': record.student.division,
                'academic_year': record.student.academic_year,
            })
    if slug == 'attendance':
        payload['subjects'] = [{'value': x.pk, 'label': str(x)} for x in Subject.objects.all()]
        student_form = form()
        student_field = student_form.fields['student']
        payload['attendance_students'] = [{
            'value': student.pk,
            'label': student_field.label_from_instance(student),
            'department': student.course,
            'academic_year': student.academic_year,
            'division': student.division,
        } for student in student_field.queryset]
        payload['subject_items'] = [_row(x, ['name','code','semester','academic_year']) for x in Subject.objects.all()]
        payload['subject_fields'] = _field_schema(modelform_factory(Subject, fields=['name','code','semester','academic_year']))
        summaries = Attendance.objects.values(
            'student_id', 'student__prn_number', 'student__name',
            'student__student_id', 'student__division', 'student__academic_year',
            'subject__name', 'subject__code',
        ).annotate(
            total_lectures=Count('id'),
            attended_lectures=Count('id', filter=Q(status=Attendance.PRESENT)),
        ).order_by('student__name', 'subject__name')
        payload['summary_items'] = [{
            'student_record_id': item['student_id'],
            'student_id': item['student__prn_number'] or str(item['student_id']),
            'student_name': item['student__name'],
            'roll_number': item['student__student_id'],
            'division': item['student__division'],
            'academic_year': item['student__academic_year'],
            'subject': item['subject__name'],
            'subject_code': item['subject__code'],
            'total_lectures': item['total_lectures'],
            'attended_lectures': item['attended_lectures'],
            'absent_lectures': item['total_lectures'] - item['attended_lectures'],
            'percentage': round(item['attended_lectures'] * 100 / item['total_lectures'], 1) if item['total_lectures'] else 0,
        } for item in summaries]
    if slug == 'events':
        for item, event in zip(payload['items'], rows_list):
            item['display']['participants'] = event.participant_count
            item['display']['registered_participants'] = event.participant_count
            item['display']['event_status'] = event.status
    if slug == 'library':
        for item, book in zip(payload['items'], rows_list):
            item['display']['book_status'] = book.status
    if slug == 'exams':
        payload['subjects'] = [{'value': x.pk, 'label': str(x)} for x in Subject.objects.all()]
        payload['subject_items'] = [_row(x, ['name','code','semester','academic_year']) for x in Subject.objects.all()]
        payload['subject_fields'] = _field_schema(modelform_factory(Subject, fields=['name','code','semester','academic_year']))
        result_module = {
            'model': ExamResult,
            'fields': [
                'student','exam_name','exam_type','academic_year','subject','semester',
                'marks_obtained','max_marks','result_date','published',
            ],
            'form_class': ExamResultForm,
        }
        result_rows = ExamResult.objects.select_related('student','subject')
        payload['results'] = []
        for result in result_rows:
            row = _row(result, result_module['fields'])
            row['values']['grade'] = result.grade
            row['display']['grade'] = result.grade
            payload['results'].append(row)
        payload['result_fields'] = _field_schema(ExamResultForm())
        payload['result_items'] = payload['results']
    if slug == 'library':
        payload['loans'] = [{
            'id': x.pk, 'student_id': x.student.prn_number or str(x.student_id),
            'student_name': x.student.name, 'student': str(x.student),
            'book_id': x.book.book_id if x.book else '',
            'book_title': x.book_title, 'issued': x.issued_date.isoformat(),
            'due': x.due_date.isoformat(),
            'return_date': x.returned_date.isoformat() if x.returned_date else '',
            'status': 'Returned' if x.returned else 'Issued',
            'returned': x.returned,
        } for x in LibraryRecord.objects.select_related('student', 'book')]
        payload['issue_fields'] = _field_schema(LibraryIssueForm())
    return payload


def _module_info(module, role):
    return {'slug': module['slug'], 'title': module[f'{role}_title'], 'description': module[f'{role}_description'], 'icon': module['icon']}


@require_http_methods(['GET'])
def api_public_highlights(request):
    today = timezone.localdate()
    books_agg = LibraryBook.objects.aggregate(total=Sum('total_copies'))
    events = CampusEvent.objects.filter(published=True, event_date__gte=today).annotate(
        participant_count=Count('registrations'),
    ).order_by('event_date', 'event_time')[:4]
    notices = Notice.objects.filter(is_published=True, audience='all').order_by('-is_important', '-posted_at')[:4]
    return JsonResponse({
        'stats': {
            'students': Student.objects.count(),
            'subjects': Subject.objects.count(),
            'events': CampusEvent.objects.filter(published=True).count(),
            'books': books_agg['total'] or 0,
        },
        'events': [
            {
                'id': event.pk,
                'title': event.title,
                'category': event.category or 'Campus Event',
                'date': event.event_date.isoformat(),
                'time': event.event_time.strftime('%I:%M %p') if event.event_time else 'TBA',
                'location': event.location or 'Main Campus',
                'organizer': event.organizer or 'Campus Activities',
                'status': event.status,
                'registered_participants': event.participant_count,
                'max_participants': event.max_participants,
            }
            for event in events
        ],
        'notices': [
            {
                'id': notice.pk,
                'title': notice.title,
                'message': notice.message,
                'date': timezone.localtime(notice.posted_at).date().isoformat(),
                'important': notice.is_important,
            }
            for notice in notices
        ],
    })


@require_http_methods(['GET'])
def api_session(request):
    role = _role(request.user)
    if not role:
        return JsonResponse({'authenticated': False})
    profile = views._student_profile(request.user) if role == 'student' else None
    return JsonResponse({'authenticated': True, 'role': role,
                         'name': profile.name if profile else request.user.get_full_name().strip() or request.user.get_username(),
                         'profile': _row(profile, [
                             'name','prn_number','student_id','course','academic_year','year',
                             'division','admission_date','address','email','mobile',
                         ]) if profile else None,
                         'modules': [{'slug': slug, **_module_info({**MODULES[slug], 'slug': slug}, role)}
                                     for slug in (STUDENT_DASHBOARD_MODULES if role == 'student' else ADMIN_DASHBOARD_MODULES)]})


@require_http_methods(['POST'])
def api_auth(request, action):
    data, error_response = _parse_request_data(request)
    if error_response:
        return error_response
    if action == 'logout':
        logout(request)
        return JsonResponse({'ok': True})
    if action == 'register':
        form = StudentRegistrationForm(data)
        if not form.is_valid():
            return _json_error('Please correct the registration details.', errors=form.errors.get_json_data())
        try:
            student = form.save()
        except IntegrityError:
            return _json_error('A student with this name and roll number is already registered.', errors={'name': [{'message': 'This name and roll number combination is already in use.'}]})
        return JsonResponse({'ok': True, 'name': student.name})
    role = data.get('role')
    if role == 'student':
        name = str(data.get('name','')).strip(); roll = str(data.get('student_id','')).strip()
        student = Student.objects.select_related('user').filter(name__iexact=name, student_id__iexact=roll, user__isnull=False).first()
        user = student.user if student and student.user.check_password(data.get('password','')) else None
        if user and (not user.is_active or user.is_staff or user.is_superuser):
            user = None
    elif role == 'admin':
        user = authenticate(request, username=str(data.get('username','')).strip(), password=data.get('password',''))
        if user and not views._is_admin(user):
            user = None
    else:
        return _json_error('Choose a valid sign-in type.')
    if not user:
        return _json_error('Check your sign-in details and try again.', status=401)
    login(request, user)
    return JsonResponse({'ok': True, 'role': role})


@require_http_methods(['GET','POST'])
def api_module(request, role, slug):
    actual_role = _role(request.user)
    if actual_role != role:
        return _json_error('Please sign in to continue.', status=401)
    allowed = STUDENT_DASHBOARD_MODULES if role == 'student' else ADMIN_DASHBOARD_MODULES
    if slug not in allowed:
        return _json_error('Campus module not found.', status=404)
    if request.method == 'GET':
        return JsonResponse(_data_for_module(request, role, slug))
    data, error_response = _parse_request_data(request)
    if error_response:
        return error_response
    if role == 'student' and slug == 'students':
        profile = views._student_profile(request.user)
        form = StudentProfileForm(data, instance=profile)
    elif role == 'admin':
        module = {**MODULES[slug], 'slug': slug}
        Form = StudentAdminForm if slug == 'students' else _module_form(module)
        form = Form(data)
    else:
        return _json_error('New student records are created through student registration.', status=405)
    if form.is_valid():
        conflict = _persist_form(form)
        if conflict:
            return conflict
        return JsonResponse({'ok': True})
    return _json_error('Please correct the highlighted fields.', errors=form.errors.get_json_data())


@require_http_methods(['GET'])
def api_admin_overview(request):
    role = _role(request.user)
    if role != 'admin':
        return _json_error('Please sign in with an authorized admin account.',
                           status=401 if role is None else 403)

    attendance = Attendance.objects.aggregate(
        total=Count('id'), present=Count('id', filter=Q(status=Attendance.PRESENT)),
    )
    books = LibraryBook.objects.aggregate(
        total=Sum('total_copies'), available=Sum('available_copies'),
    )
    today = timezone.localdate()
    upcoming_events = CampusEvent.objects.filter(published=True, event_date__gte=today)
    upcoming_exams = ExamSchedule.objects.filter(published=True, exam_date__gte=today)
    metrics = {
        'students': Student.objects.count(),
        'books': books['total'] or 0,
        'available_books': books['available'] or 0,
        'issued_books': LibraryRecord.objects.filter(returned=False).count(),
        'events': CampusEvent.objects.count(),
        'upcoming_events': upcoming_events.count(),
        'exams': ExamSchedule.objects.count(),
        'attendance_percentage': round(
            (attendance['present'] or 0) * 100 / (attendance['total'] or 1), 1,
        ),
        'upcoming_exams': upcoming_exams.count(),
        'published_results': ExamResult.objects.filter(published=True).count(),
    }

    activities = []
    for item in Attendance.objects.select_related('student', 'subject').order_by('-date', '-pk')[:5]:
        activities.append({
            'date': item.date.isoformat(), 'module': 'attendance',
            'description': f'{item.student.name} — {item.subject.name}: {item.get_status_display()}',
        })
    for item in EventRegistration.objects.select_related('student', 'event').order_by('-registered_at')[:5]:
        activities.append({
            'date': item.registered_at.isoformat(), 'module': 'events',
            'description': f'{item.student.name} registered for {item.event.title}',
        })
    for item in ExamResult.objects.select_related('student', 'subject').order_by('-result_date', '-pk')[:5]:
        activities.append({
            'date': item.result_date.isoformat(), 'module': 'exams',
            'description': f'{item.exam_name} result recorded for {item.student.name} — {item.subject.name}',
        })
    activities.sort(key=lambda item: item['date'], reverse=True)

    return JsonResponse({
        'metrics': metrics,
        'chart': [
            {'label': 'Attendance recorded', 'value': metrics['attendance_percentage'], 'unit': '%'},
            {'label': 'Upcoming exams', 'value': metrics['upcoming_exams']},
            {'label': 'Published results', 'value': metrics['published_results']},
            {'label': 'Upcoming events', 'value': metrics['upcoming_events']},
        ],
        'recent_activity': activities[:8],
    })


def _parse_request_data(request):
    if request.content_type.startswith('application/x-www-form-urlencoded'):
        return request.POST, None
    try:
        return json.loads(request.body or '{}'), None
    except (json.JSONDecodeError, UnicodeDecodeError):
        return None, _json_error('Invalid JSON request body.', status=400)


@require_http_methods(['POST','PUT','DELETE'])
def api_record(request, role, slug, pk):
    if _role(request.user) != role or role != 'admin':
        return _json_error('Please sign in with an authorized admin account.', status=401)
    if slug not in ADMIN_DASHBOARD_MODULES:
        return _json_error('Campus module not found.', status=404)
    module = {**MODULES[slug], 'slug': slug}
    resource = request.GET.get('resource')
    if resource == 'subjects' and slug in ('attendance', 'exams'):
        module.update(
            model=Subject, fields=['name','code','semester','academic_year'],
            form_class=None,
        )
    elif resource == 'results' and slug == 'exams':
        module.update(
            model=ExamResult,
            fields=[
                'student','exam_name','exam_type','academic_year','subject','semester',
                'marks_obtained','max_marks','result_date','published',
            ],
            form_class=ExamResultForm,
        )
    elif resource:
        return _json_error('Campus resource not found.', status=404)
    obj = get_object_or_404(module['model'], pk=pk)
    if request.method == 'DELETE':
        if isinstance(obj, LibraryBook) and obj.loans.filter(returned=False).exists():
            return _json_error('Cannot delete a book while copies are currently issued.', status=400)
        obj.delete()
        return JsonResponse({'ok': True})
    data, error_response = _parse_request_data(request)
    if error_response:
        return error_response
    Form = module.get('form_class') or modelform_factory(module['model'], fields=module['fields'])
    form = Form(data, instance=obj)
    if form.is_valid():
        conflict = _persist_form(form)
        if conflict:
            return conflict
        return JsonResponse({'ok': True})
    return _json_error('Please correct the highlighted fields.', errors=form.errors.get_json_data())


@require_http_methods(['GET','POST'])
def api_action(request, role, slug, action, pk=None):
    if _role(request.user) != role:
        return _json_error('Please sign in to continue.', status=401)
    if request.method == 'GET':
        data = {}
    else:
        data, error_response = _parse_request_data(request)
        if error_response:
            return error_response
    if role == 'student' and slug == 'events' and action == 'register' and request.method == 'POST':
        student = views._student_profile(request.user)
        with transaction.atomic():
            event = get_object_or_404(
                CampusEvent.objects.select_for_update(),
                pk=pk, published=True,
            )
            existing = EventRegistration.objects.filter(student=student, event=event).exists()
            today = timezone.localdate()
            if (
                not event.registration_open
                or event.status == 'Completed'
                or event.event_date < today
                or event.registration_deadline and event.registration_deadline < today
            ):
                return _json_error('Registration for this event is closed.', status=400)
            if (
                not existing and event.max_participants is not None
                and event.registrations.count() >= event.max_participants
            ):
                return _json_error('This event has reached its participant limit.', status=400)
            EventRegistration.objects.get_or_create(student=student, event=event)
        return JsonResponse({'ok': True})
    if role != 'admin':
        return _json_error('This action is not available.', status=403)
    if slug == 'students' and action == 'detail' and pk and request.method == 'GET':
        student = get_object_or_404(Student, pk=pk)
        attendance = Attendance.objects.filter(student=student).select_related('subject')
        stats = attendance.aggregate(total=Count('id'), present=Count('id', filter=Q(status=Attendance.PRESENT)))
        return JsonResponse({'student': {
                                         'id': student.pk, 'name': student.name,
                                         'roll_number': student.student_id, 'prn_number': student.prn_number,
                                         'email': student.email, 'mobile': student.mobile, 'department': student.course,
                                         'academic_year': student.academic_year, 'year': student.year,
                                         'division': student.division,
                                         'admission_date': student.admission_date.isoformat() if student.admission_date else '',
                                         'address': student.address},
                             'attendance': [{'subject': x.subject.name, 'date': x.date.isoformat(), 'lecture': x.lecture_number, 'status': x.status} for x in attendance],
                             'attendance_percentage': round((stats['present'] or 0)*100/(stats['total'] or 1), 1),
                             'results': [{'exam': x.exam_name, 'subject': x.subject.name, 'marks': str(x.marks_obtained), 'max_marks': str(x.max_marks), 'grade': x.grade, 'published': x.published}
                                         for x in ExamResult.objects.filter(student=student).select_related('subject')],
                             'loans': [{'title': x.book_title, 'issued': x.issued_date.isoformat(), 'due': x.due_date.isoformat(), 'returned': x.returned}
                                       for x in LibraryRecord.objects.filter(student=student)]})
    if slug == 'events' and action == 'detail' and pk and request.method == 'GET':
        event = get_object_or_404(CampusEvent, pk=pk)
        return JsonResponse({
            'id': event.pk, 'title': event.title, 'category': event.category,
            'description': event.description, 'event_date': event.event_date.isoformat(),
            'start_time': event.event_time.isoformat() if event.event_time else '',
            'end_time': event.end_time.isoformat() if event.end_time else '',
            'venue': event.location, 'organizer': event.organizer,
            'faculty_coordinator': event.faculty_coordinator,
            'registration_deadline': event.registration_deadline.isoformat() if event.registration_deadline else '',
            'max_participants': event.max_participants,
            'registered_participants': event.registrations.count(),
            'status': event.status,
        })
    if slug in ('attendance', 'exams') and action == 'subjects':
        if request.method != 'POST':
            return _json_error('Method not allowed.', status=405)
        Form = modelform_factory(Subject, fields=['name','code','semester','academic_year'])
        form = Form(data)
    elif slug == 'exams' and action == 'results':
        if request.method != 'POST':
            return _json_error('Method not allowed.', status=405)
        form = ExamResultForm(data)
    elif slug == 'library' and action == 'issue':
        if request.method != 'POST':
            return _json_error('Method not allowed.', status=405)
        form = LibraryIssueForm(data)
        if form.is_valid():
            try:
                conflict = _persist_form(form)
            except ValidationError as error:
                return _json_error(str(error))
            if conflict:
                return conflict
            return JsonResponse({'ok': True})
    elif slug == 'library' and action == 'return' and pk:
        if request.method != 'POST':
            return _json_error('Method not allowed.', status=405)
        with transaction.atomic():
            loan = get_object_or_404(LibraryRecord.objects.select_for_update().select_related('book'), pk=pk)
            if not loan.returned:
                loan.returned = True; loan.returned_date = timezone.localdate(); loan.save(update_fields=['returned','returned_date'])
                if loan.book_id:
                    LibraryBook.objects.filter(pk=loan.book_id).update(available_copies=F('available_copies') + 1)
        return JsonResponse({'ok': True})
    elif slug == 'events' and action == 'registrations' and pk:
        event = get_object_or_404(CampusEvent, pk=pk)
        return JsonResponse({'event': event.title, 'event_id': event.pk, 'registrations': [
            {'id': r.pk, 'student_id': r.student.prn_number or str(r.student.pk),
             'name': r.student.name, 'roll_number': r.student.student_id,
             'division': r.student.division, 'academic_year': r.student.academic_year,
             'registered_at': r.registered_at.isoformat()}
            for r in event.registrations.select_related('student').all()]})
    elif slug == 'events' and action == 'delete-registration' and pk:
        if request.method != 'POST':
            return _json_error('Method not allowed.', status=405)
        get_object_or_404(EventRegistration, pk=pk).delete()
        return JsonResponse({'ok': True})
    else:
        return _json_error('Unknown action.', status=404)
    if form.is_valid():
        conflict = _persist_form(form)
        if conflict:
            return conflict
        return JsonResponse({'ok': True})
    return _json_error('Please correct the highlighted fields.', errors=form.errors.get_json_data())

