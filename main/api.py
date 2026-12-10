"""JSON endpoints used by the React campus portal."""
from datetime import date, datetime
from decimal import Decimal

from django import forms
from django.contrib.auth import authenticate, login, logout
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.db.models import Count, F, Q
from django.forms import modelform_factory
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.http import require_http_methods

from . import views
from .forms import ExamResultForm, LibraryIssueForm, StudentProfileForm, StudentRegistrationForm
from .modules import ADMIN_DASHBOARD_MODULES, MODULES, STUDENT_DASHBOARD_MODULES
from .models import (Attendance, CampusEvent, EventRegistration, ExamResult, ExamSchedule,
                     LibraryBook, LibraryRecord, Notice, Student, Subject)


def _json_error(message, status=400, errors=None):
    payload = {'error': message}
    if errors:
        payload['errors'] = errors
    return JsonResponse(payload, status=status)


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
            return {'module': _module_info(module, role), 'profile': _row(profile, ['name','student_id','prn_number','email','mobile','course','academic_year','division']),
                    'profile_completion': profile.profile_completion, 'fields': _field_schema(StudentProfileForm(instance=profile))}
        if slug == 'attendance':
            grouped = Attendance.objects.filter(student=profile).values('subject__name','subject__code').annotate(
                total=Count('id'), present=Count('id', filter=Q(status=Attendance.PRESENT)),
            ).order_by('subject__name')
            items = [{'subject': f"{g['subject__name']} ({g['subject__code']})", 'total': g['total'], 'present': g['present'],
                      'absent': g['total']-g['present'], 'percentage': round(g['present']*100/g['total'],1) if g['total'] else 0} for g in grouped]
            total = sum(item['total'] for item in items); present = sum(item['present'] for item in items)
            return {'module': _module_info(module, role), 'items': items, 'overall': round(present*100/total,1) if total else 0}
        if slug == 'events':
            registered = set(EventRegistration.objects.filter(student=profile).values_list('event_id', flat=True))
            items = list(CampusEvent.objects.filter(published=True))
            return {'module': _module_info(module, role), 'items': [
                {'id': e.pk, 'title': e.title, 'date': e.event_date.isoformat(), 'time': e.event_time.isoformat() if e.event_time else '',
                 'location': e.location, 'description': e.description, 'registration_open': e.registration_open and e.event_date >= date.today(),
                 'registered': e.pk in registered} for e in items]}
        if slug == 'exams':
            schedules = ExamSchedule.objects.filter(published=True).select_related('subject')
            results = ExamResult.objects.filter(student=profile, published=True).select_related('subject')
            return {'module': _module_info(module, role), 'schedules': [
                {'semester': x.semester, 'subject': x.subject.name, 'date': x.exam_date.isoformat(), 'time': x.exam_time.isoformat(), 'venue': x.venue} for x in schedules],
                'results': [{'exam': x.exam_name, 'semester': x.semester, 'subject': x.subject.name,
                             'marks': str(x.marks_obtained), 'max_marks': str(x.max_marks), 'percentage': str(x.percentage), 'date': x.result_date.isoformat()} for x in results]}
        if slug == 'library':
            return {'module': _module_info(module, role), 'books': [
                {'id': b.pk, 'book_id': b.book_id, 'title': b.title, 'author': b.author, 'available': b.available_copies, 'total': b.total_copies} for b in LibraryBook.objects.all()],
                'loans': [{'id': x.pk, 'title': x.book_title, 'author': x.author, 'issued': x.issued_date.isoformat(), 'due': x.due_date.isoformat(), 'returned': x.returned} for x in LibraryRecord.objects.filter(student=profile)]}
        notices = Notice.objects.filter(is_published=True, audience__in=['all','students'])
        return {'module': _module_info(module, role), 'items': [
            {'id': n.pk, 'title': n.title, 'message': n.message, 'date': timezone.localtime(n.posted_at).date().isoformat(), 'important': n.is_important} for n in notices]}

    queryset = module['model'].objects.all()
    if slug == 'students':
        query = request.GET.get('q', '').strip()
        if query:
            queryset = queryset.filter(Q(name__icontains=query)|Q(student_id__icontains=query)|Q(prn_number__icontains=query))
    fields = module['fields']
    form = _module_form(module)
    info = _module_info(module, role)
    payload = {'module': info, 'items': [_row(obj, fields) for obj in queryset],
               'fields': _field_schema(form), 'can_create': slug != 'students'}
    if slug == 'attendance':
        payload['subjects'] = [{'value': x.pk, 'label': str(x)} for x in Subject.objects.all()]
        payload['subject_items'] = [_row(x, ['name','code','semester','academic_year']) for x in Subject.objects.all()]
        payload['subject_fields'] = _field_schema(modelform_factory(Subject, fields=['name','code','semester','academic_year']))
    if slug == 'exams':
        payload['subjects'] = [{'value': x.pk, 'label': str(x)} for x in Subject.objects.all()]
        result_module = {'model': ExamResult, 'fields': ['student','exam_name','subject','semester','marks_obtained','max_marks','result_date','published'], 'form_class': ExamResultForm}
        payload['results'] = [_row(x, result_module['fields']) for x in ExamResult.objects.select_related('student','subject')]
        payload['result_fields'] = _field_schema(ExamResultForm())
        payload['result_items'] = payload['results']
    if slug == 'library':
        payload['loans'] = [{'id': x.pk, 'student': str(x.student), 'book_title': x.book_title, 'issued': x.issued_date.isoformat(),
                             'due': x.due_date.isoformat(), 'returned': x.returned} for x in LibraryRecord.objects.select_related('student')]
        payload['issue_fields'] = _field_schema(LibraryIssueForm())
    if slug == 'attendance':
        payload['subject_fields'] = _field_schema(modelform_factory(Subject, fields=['name','code','semester','academic_year'])())
    return payload


def _module_info(module, role):
    return {'slug': module['slug'], 'title': module[f'{role}_title'], 'description': module[f'{role}_description'], 'icon': module['icon']}


@require_http_methods(['GET'])
def api_session(request):
    role = _role(request.user)
    if not role:
        return JsonResponse({'authenticated': False})
    profile = views._student_profile(request.user) if role == 'student' else None
    return JsonResponse({'authenticated': True, 'role': role,
                         'name': profile.name if profile else request.user.get_full_name().strip() or request.user.get_username(),
                         'modules': [{'slug': slug, **_module_info({**MODULES[slug], 'slug': slug}, role)}
                                     for slug in (STUDENT_DASHBOARD_MODULES if role == 'student' else ADMIN_DASHBOARD_MODULES)]})


@require_http_methods(['POST'])
def api_auth(request, action):
    data = request.POST if request.content_type.startswith('application/x-www-form-urlencoded') else __import__('json').loads(request.body or '{}')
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
        if user and (user.is_staff or user.is_superuser):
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
    if role == 'student' and slug == 'students':
        profile = views._student_profile(request.user)
        form = StudentProfileForm(_request_data(request), instance=profile)
    elif role == 'admin' and slug != 'students':
        module = {**MODULES[slug], 'slug': slug}
        Form = _module_form(module)
        form = Form(_request_data(request))
    else:
        return _json_error('New student records are created through student registration.', status=405)
    if form.is_valid():
        form.save()
        return JsonResponse({'ok': True})
    return _json_error('Please correct the highlighted fields.', errors=form.errors.get_json_data())


def _request_data(request):
    if request.content_type.startswith('application/x-www-form-urlencoded'):
        return request.POST
    import json
    return json.loads(request.body or '{}')


@require_http_methods(['POST','PUT','DELETE'])
def api_record(request, role, slug, pk):
    if _role(request.user) != role or role != 'admin':
        return _json_error('Please sign in with an authorized admin account.', status=401)
    if slug not in ADMIN_DASHBOARD_MODULES:
        return _json_error('Campus module not found.', status=404)
    module = {**MODULES[slug], 'slug': slug}
    resource = request.GET.get('resource')
    if resource == 'subjects' and slug == 'attendance':
        module.update(model=Subject, fields=['name','code','semester','academic_year'])
    elif resource == 'results' and slug == 'exams':
        module.update(model=ExamResult, fields=['student','exam_name','subject','semester','marks_obtained','max_marks','result_date','published'], form_class=ExamResultForm)
    elif resource:
        return _json_error('Campus resource not found.', status=404)
    obj = get_object_or_404(module['model'], pk=pk)
    if request.method == 'DELETE':
        obj.delete()
        return JsonResponse({'ok': True})
    Form = module.get('form_class') or modelform_factory(module['model'], fields=module['fields'])
    form = Form(_request_data(request), instance=obj)
    if form.is_valid():
        form.save()
        return JsonResponse({'ok': True})
    return _json_error('Please correct the highlighted fields.', errors=form.errors.get_json_data())


@require_http_methods(['GET','POST'])
def api_action(request, role, slug, action, pk=None):
    if _role(request.user) != role:
        return _json_error('Please sign in to continue.', status=401)
    data = _request_data(request) if request.method != 'GET' else {}
    if role == 'student' and slug == 'events' and action == 'register':
        student = views._student_profile(request.user)
        event = get_object_or_404(CampusEvent, pk=pk, published=True)
        if not event.registration_open or event.event_date < date.today():
            return _json_error('Registration for this event is closed.', status=400)
        EventRegistration.objects.get_or_create(student=student, event=event)
        return JsonResponse({'ok': True})
    if role != 'admin':
        return _json_error('This action is not available.', status=403)
    if slug == 'students' and action == 'detail' and pk and request.method == 'GET':
        student = get_object_or_404(Student, pk=pk)
        attendance = Attendance.objects.filter(student=student).select_related('subject')
        stats = attendance.aggregate(total=Count('id'), present=Count('id', filter=Q(status=Attendance.PRESENT)))
        return JsonResponse({'student': {'name': student.name, 'roll_number': student.student_id, 'prn_number': student.prn_number,
                                         'email': student.email, 'mobile': student.mobile, 'department': student.course,
                                         'academic_year': student.academic_year, 'division': student.division},
                             'attendance': [{'subject': x.subject.name, 'date': x.date.isoformat(), 'lecture': x.lecture_number, 'status': x.status} for x in attendance],
                             'attendance_percentage': round((stats['present'] or 0)*100/(stats['total'] or 1), 1),
                             'results': [{'exam': x.exam_name, 'subject': x.subject.name, 'marks': str(x.marks_obtained), 'max_marks': str(x.max_marks), 'published': x.published}
                                         for x in ExamResult.objects.filter(student=student).select_related('subject')],
                             'loans': [{'title': x.book_title, 'issued': x.issued_date.isoformat(), 'due': x.due_date.isoformat(), 'returned': x.returned}
                                       for x in LibraryRecord.objects.filter(student=student)]})
    if slug == 'attendance' and action == 'subjects':
        Form = modelform_factory(Subject, fields=['name','code','semester','academic_year'])
        form = Form(data)
    elif slug == 'exams' and action == 'results':
        form = ExamResultForm(data)
    elif slug == 'library' and action == 'issue':
        form = LibraryIssueForm(data)
        if form.is_valid():
            try:
                form.save()
            except ValidationError as error:
                return _json_error(str(error))
            return JsonResponse({'ok': True})
    elif slug == 'library' and action == 'return' and pk:
        with transaction.atomic():
            loan = get_object_or_404(LibraryRecord.objects.select_for_update().select_related('book'), pk=pk)
            if not loan.returned:
                loan.returned = True; loan.returned_date = date.today(); loan.save(update_fields=['returned','returned_date'])
                if loan.book_id:
                    LibraryBook.objects.filter(pk=loan.book_id).update(available_copies=F('available_copies') + 1)
        return JsonResponse({'ok': True})
    elif slug == 'events' and action == 'registrations' and pk:
        event = get_object_or_404(CampusEvent, pk=pk)
        return JsonResponse({'event': event.title, 'event_id': event.pk, 'registrations': [
            {'id': r.pk, 'name': r.student.name, 'roll_number': r.student.student_id, 'registered_at': r.registered_at.isoformat()}
            for r in event.registrations.select_related('student').all()]})
    elif slug == 'events' and action == 'delete-registration' and pk:
        get_object_or_404(EventRegistration, pk=pk).delete()
        return JsonResponse({'ok': True})
    else:
        return _json_error('Unknown action.', status=404)
    if form.is_valid():
        form.save()
        return JsonResponse({'ok': True})
    return _json_error('Please correct the highlighted fields.', errors=form.errors.get_json_data())

