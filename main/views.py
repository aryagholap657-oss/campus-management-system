from datetime import date, datetime, time
from decimal import Decimal

from django import forms
from django.contrib.auth import login as auth_login, logout as auth_logout
from django.contrib import messages
from django.contrib.auth.forms import AuthenticationForm
from django.core.exceptions import ValidationError
from django.db import IntegrityError, models, transaction
from django.db.models import Count, Q
from django.forms import modelform_factory
from django.http import Http404
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.views.decorators.http import require_POST

from .forms import (
    AdminRegistrationForm, ExamResultForm, LibraryIssueForm, StudentAdminForm,
    StudentProfileForm, StudentRegistrationForm,
)
from .modules import ADMIN_DASHBOARD_MODULES, MODULES, STUDENT_DASHBOARD_MODULES
from .models import (
    Attendance, CampusEvent, EventRegistration, ExamResult, ExamSchedule,
    LibraryBook, LibraryRecord, Notice, Student, Subject,
)


def home(request):
    return render(request, 'home.html')


def student_register(request):
    form = StudentRegistrationForm(request.POST if request.method == 'POST' else None)
    if request.method == 'POST' and form.is_valid():
        try:
            student = form.save()
        except IntegrityError:
            form.add_error(None, 'A student account already uses this roll number or PRN number.')
        else:
            messages.success(request, f'Registration complete for {student.name}. You can now log in.')
            return redirect('student_login')
    return render(request, 'main/student_register.html', {'form': form})


def _student_profile(user):
    if not user.is_authenticated:
        return None
    try:
        return user.student_profile
    except Student.DoesNotExist:
        return None


def _is_admin(user):
    return user.is_authenticated and (user.is_staff or user.is_superuser)


def _is_student(user):
    return user.is_authenticated and not user.is_staff and not user.is_superuser and _student_profile(user) is not None


def student_login(request):
    form = AuthenticationForm(request, data=request.POST or None)
    form.fields['username'].label = 'Roll Number'
    form.fields['username'].widget.attrs.update({'placeholder': 'Enter your roll number', 'autocomplete': 'username'})
    form.fields['password'].widget.attrs.update({'placeholder': 'Enter your password', 'autocomplete': 'current-password'})
    error = ''
    if request.method == 'POST' and form.is_valid():
        user = form.get_user()
        profile = _student_profile(user)
        if profile and not user.is_staff and not user.is_superuser:
            auth_login(request, user)
            return redirect('student_dashboard')
        error = 'This account is not set up for student access.'
    elif request.method == 'POST':
        error = 'Check your roll number and password, then try again.'
    return render(request, 'main/student_login.html', {'form': form, 'error': error})


def admin_login(request):
    is_registration = request.method == 'POST' and request.POST.get('action') == 'register_admin'
    form = AuthenticationForm(request, data=request.POST if request.method == 'POST' and not is_registration else None)
    form.fields['username'].label = 'Admin username'
    form.fields['username'].widget.attrs.update({'placeholder': 'Enter your admin username', 'autocomplete': 'username'})
    form.fields['password'].widget.attrs.update({'placeholder': 'Enter your password', 'autocomplete': 'current-password'})
    error = ''
    registration_form = AdminRegistrationForm(request.POST if is_registration else None)
    if is_registration:
        if registration_form.is_valid():
            try:
                admin_user = registration_form.save()
            except IntegrityError:
                registration_form.add_error('username', 'That username is already in use. Choose another one.')
            else:
                messages.success(request, f'Admin account created for {admin_user.get_full_name()}. You can now log in.')
                return redirect('admin_login')
    elif request.method == 'POST' and form.is_valid():
        user = form.get_user()
        if _is_admin(user):
            auth_login(request, user)
            return redirect('admin_dashboard')
        error = 'This account does not have admin access.'
    elif request.method == 'POST':
        error = 'Check your username and password, then try again.'
    return render(request, 'main/admin_login.html', {
        'form': form, 'error': error, 'registration_form': registration_form,
        'show_registration': is_registration,
    })


def _dashboard_modules(slugs, role):
    result = []
    for slug in slugs:
        details = MODULES[slug]
        result.append({
            **details,
            'title': details[f'{role}_title'],
            'description': details[f'{role}_description'],
            'url': reverse(f'{role}_module', kwargs={'slug': slug}),
        })
    return result


def student_dashboard(request):
    profile = _student_profile(request.user)
    if profile is None or not _is_student(request.user):
        return redirect('student_login')
    return render(request, 'main/student_dashboard.html', {
        'student_name': profile.name,
        'profile': profile,
        'modules': _dashboard_modules(STUDENT_DASHBOARD_MODULES, 'student'),
    })


@require_POST
def student_logout(request):
    if _is_student(request.user):
        auth_logout(request)
    return redirect('home')


def admin_dashboard(request):
    if not _is_admin(request.user):
        return redirect('admin_login')
    return render(request, 'main/admin_dashboard.html', {
        'modules': _dashboard_modules(ADMIN_DASHBOARD_MODULES, 'admin'),
        'admin_name': request.user.get_full_name().strip() or request.user.get_username(),
    })


@require_POST
def admin_logout(request):
    if _is_admin(request.user):
        auth_logout(request)
    return redirect('home')


def _get_module(slug):
    module = MODULES.get(slug)
    if module is None:
        raise Http404('Campus module not found.')
    return module


def _get_rows(queryset, module, admin=False):
    rows = []
    model = module['model']
    for obj in queryset:
        cells = []
        for field_name in module['columns']:
            field = model._meta.get_field(field_name)
            if hasattr(obj, f'get_{field_name}_display'):
                value = getattr(obj, f'get_{field_name}_display')()
            else:
                value = getattr(obj, field_name)
                if isinstance(value, bool):
                    value = 'Yes' if value else 'No'
                elif isinstance(value, datetime):
                    value = value.strftime('%b %d, %Y %I:%M %p')
                elif isinstance(value, time):
                    value = value.strftime('%I:%M %p')
                elif isinstance(value, date):
                    value = value.strftime('%b %d, %Y')
                else:
                    value = str(value)
            cells.append({'label': field.verbose_name.title(), 'value': value})
        row = {'id': obj.pk, 'cells': cells}
        if admin:
            resource_query = f"?resource={module['resource']}" if module.get('resource') else ''
            row.update({
                'edit_url': reverse('admin_module_edit', kwargs={'slug': module['slug'], 'pk': obj.pk}) + resource_query,
                'delete_url': reverse('admin_module_delete', kwargs={'slug': module['slug'], 'pk': obj.pk}) + resource_query,
            })
        if isinstance(obj, CampusEvent):
            row['registrations_url'] = reverse('admin_event_registrations', kwargs={'event_id': obj.pk}) if admin else ''
            row['registration_count'] = obj.registrations.count()
        if admin and isinstance(obj, Student):
            row['profile_url'] = reverse('admin_student_detail', kwargs={'student_id': obj.pk})
        if admin and isinstance(obj, Attendance):
            row['report_url'] = f"{reverse('admin_module', kwargs={'slug': 'attendance'})}?student={obj.student_id}"
        rows.append(row)
    return rows


def _module_form(module):
    if module.get('form_class'):
        return module['form_class']
    widgets = {}
    for field_name in module['fields']:
        field = module['model']._meta.get_field(field_name)
        if isinstance(field, models.DateTimeField):
            widgets[field_name] = forms.DateTimeInput(attrs={'type': 'datetime-local'})
        elif isinstance(field, models.DateField):
            widgets[field_name] = forms.DateInput(attrs={'type': 'date'})
        elif isinstance(field, models.TimeField):
            widgets[field_name] = forms.TimeInput(attrs={'type': 'time'})
    return modelform_factory(module['model'], fields=module['fields'], widgets=widgets)


def _student_rows(request, slug, profile, module):
    if slug == 'students':
        return _get_rows([profile], module)
    if slug == 'attendance':
        grouped = Attendance.objects.filter(student=profile).values(
            'subject__name', 'subject__code',
        ).annotate(
            total=Count('id'), present=Count('id', filter=Q(status=Attendance.PRESENT)),
        ).order_by('subject__name')
        rows = []
        for group in grouped:
            total = group['total']
            present = group['present']
            rows.append({'cells': [
                {'label': 'Subject', 'value': f"{group['subject__name']} ({group['subject__code']})"},
                {'label': 'Total Lectures', 'value': total},
                {'label': 'Present Lectures', 'value': present},
                {'label': 'Absent Lectures', 'value': total - present},
                {'label': 'Attendance', 'value': f'{present * 100 / total:.1f}%' if total else '0%'},
            ]})
        return rows
    if slug == 'events':
        events = CampusEvent.objects.filter(published=True)
        registrations = set(EventRegistration.objects.filter(student=profile).values_list('event_id', flat=True))
        return [{'id': event.pk, 'cells': [
            {'label': 'Event Name', 'value': event.title},
            {'label': 'Date', 'value': event.event_date.strftime('%b %d, %Y')},
            {'label': 'Time', 'value': event.event_time.strftime('%I:%M %p') if event.event_time else 'To be announced'},
            {'label': 'Venue', 'value': event.location},
            {'label': 'Description', 'value': event.description},
        ], 'registration_open': event.registration_open and event.event_date >= date.today(),
            'registered': event.pk in registrations} for event in events]
    if slug == 'exams':
        schedules = ExamSchedule.objects.filter(published=True)
        results = ExamResult.objects.filter(student=profile, published=True)
        summaries = {}
        for result in results:
            key = (result.semester or 'Results', result.exam_name)
            summary = summaries.setdefault(key, {
                'semester': key[0], 'exam_name': key[1], 'total': Decimal('0'),
                'maximum': Decimal('0'), 'results': [],
            })
            summary['total'] += result.marks_obtained
            summary['maximum'] += result.max_marks
            summary['results'].append(result)
        for summary in summaries.values():
            summary['percentage'] = (
                (summary['total'] * Decimal('100') / summary['maximum']).quantize(Decimal('0.1'))
                if summary['maximum'] else Decimal('0')
            )
        return {
            'schedules': [{'semester': item.semester, 'subject': item.subject.name,
                'date': item.exam_date, 'time': item.exam_time, 'venue': item.venue} for item in schedules],
            'summaries': list(summaries.values()),
        }
    if slug == 'library':
        return {
            'books': list(LibraryBook.objects.all()),
            'loans': list(LibraryRecord.objects.filter(student=profile).select_related('book')),
        }
    if slug == 'notices':
        return list(Notice.objects.filter(is_published=True, audience__in=['all', 'students']))
    return []


def student_module(request, slug):
    profile = _student_profile(request.user)
    if profile is None or not _is_student(request.user):
        return redirect('student_login')
    if slug not in STUDENT_DASHBOARD_MODULES:
        raise Http404('Student module not found.')
    module = {**_get_module(slug), 'slug': slug}
    if slug == 'students':
        form = StudentProfileForm(request.POST or None, instance=profile)
        if request.method == 'POST' and form.is_valid():
            form.save()
            messages.success(request, 'Your student profile has been saved.')
            return redirect('student_module', slug='students')
        return render(request, 'main/student_profile.html', {
            'profile': profile, 'form': form, 'student_name': profile.name,
            'dashboard_url': reverse('student_dashboard'),
            'nav_modules': _dashboard_modules(STUDENT_DASHBOARD_MODULES, 'student'),
        })
    if slug == 'attendance':
        records = _student_rows(request, slug, profile, module)
        stats = Attendance.objects.filter(student=profile).aggregate(
            total=Count('id'), present=Count('id', filter=Q(status=Attendance.PRESENT)),
        )
        total = stats['total'] or 0
        overall = round((stats['present'] or 0) * 100 / total, 1) if total else 0
        return render(request, 'main/student_module.html', {
            'role': 'student', 'module': module, 'records': records,
            'overall_attendance': overall, 'student_name': profile.name,
            'dashboard_url': reverse('student_dashboard'),
        })
    if slug == 'exams':
        data = _student_rows(request, slug, profile, module)
        return render(request, 'main/student_exams.html', {
            'student_name': profile.name, 'dashboard_url': reverse('student_dashboard'), **data,
            'nav_modules': _dashboard_modules(STUDENT_DASHBOARD_MODULES, 'student'),
        })
    if slug == 'library':
        data = _student_rows(request, slug, profile, module)
        return render(request, 'main/student_library.html', {
            'student_name': profile.name, 'dashboard_url': reverse('student_dashboard'), **data,
            'nav_modules': _dashboard_modules(STUDENT_DASHBOARD_MODULES, 'student'),
        })
    return render(request, 'main/student_module.html', {
        'role': 'student', 'module': module,
        'records': _student_rows(request, slug, profile, module),
        'student_name': profile.name,
        'dashboard_url': reverse('student_dashboard'),
        'nav_modules': _dashboard_modules(STUDENT_DASHBOARD_MODULES, 'student'),
    })


@require_POST
def event_register(request, event_id):
    profile = _student_profile(request.user)
    if profile is None or not _is_student(request.user):
        return redirect('student_login')
    event = get_object_or_404(CampusEvent, pk=event_id, published=True)
    if event.registration_open and event.event_date >= date.today():
        _, created = EventRegistration.objects.get_or_create(student=profile, event=event)
        if created:
            messages.success(request, 'You are registered for this campus event.')
        else:
            messages.info(request, 'You are already registered for this event.')
    return redirect('student_module', slug='events')


def admin_module(request, slug):
    if not _is_admin(request.user):
        return redirect('admin_login')
    module = {**_get_module(slug), 'slug': slug}
    Form = _module_form(module)
    subject_module = {
        **module, 'resource': 'subjects', 'model': Subject,
        'fields': ['name', 'code', 'semester', 'academic_year'],
        'columns': ['name', 'code', 'semester', 'academic_year'],
    } if slug == 'attendance' else None
    result_module = {
        **module, 'resource': 'results', 'model': ExamResult, 'form_class': ExamResultForm,
        'fields': ['student', 'exam_name', 'subject', 'semester', 'marks_obtained', 'max_marks', 'result_date', 'published'],
        'columns': ['student', 'exam_name', 'semester', 'subject', 'marks_obtained', 'max_marks', 'result_date', 'published'],
    } if slug == 'exams' else None
    subject_form = _module_form(subject_module)(prefix='subjects') if subject_module else None
    result_form = ExamResultForm(prefix='results') if result_module else None
    subject_rows = _get_rows(Subject.objects.all(), subject_module, admin=True) if subject_module else []
    result_rows = _get_rows(ExamResult.objects.select_related('student', 'subject'), result_module, admin=True) if result_module else []
    action = request.POST.get('action') if request.method == 'POST' else None
    if action == 'subjects' and subject_form:
        subject_form = _module_form(subject_module)(request.POST, prefix='subjects')
        if subject_form.is_valid():
            subject_form.save()
            messages.success(request, 'The subject has been saved.')
            return redirect('admin_module', slug=slug)
    if action == 'results' and result_form:
        result_form = ExamResultForm(request.POST, prefix='results')
        if result_form.is_valid():
            result_form.save()
            messages.success(request, 'The result has been saved.')
            return redirect('admin_module', slug=slug)
    if slug == 'library' and request.method == 'POST' and request.POST.get('action') == 'issue':
        issue_form = LibraryIssueForm(request.POST)
        if issue_form.is_valid():
            try:
                issue_form.save()
            except ValidationError as error:
                issue_form.add_error('book', error)
            else:
                messages.success(request, 'The book has been issued.')
                return redirect('admin_module', slug=slug)
        form = Form()
    else:
        form = Form(request.POST or None)
        issue_form = LibraryIssueForm() if slug == 'library' else None
        if request.method == 'POST' and request.POST.get('action') != 'issue' and form.is_valid():
            form.save()
            messages.success(request, 'The record has been saved.')
            return redirect('admin_module', slug=slug)

    queryset = module['model'].objects.all()
    search = request.GET.get('q', '').strip()
    report_student = None
    if slug == 'students' and search:
        queryset = queryset.filter(
            Q(name__icontains=search) | Q(student_id__icontains=search) | Q(prn_number__icontains=search)
        )
    if slug == 'attendance' and request.GET.get('student'):
        report_student = get_object_or_404(Student, pk=request.GET['student'])
        queryset = queryset.filter(student=report_student)
    context = {
        'role': 'admin', 'module': module,
        'records': _get_rows(queryset, module, admin=True),
        'form': form,
        'form_title': f'Add {module["model"]._meta.verbose_name}',
        'submit_label': 'Add record',
        'student_name': request.user.get_short_name() or request.user.get_username(),
        'dashboard_url': reverse('admin_dashboard'),
        'search': search,
        'report_student': report_student,
        'subject_form': subject_form, 'subject_rows': subject_rows,
        'result_form': result_form, 'result_rows': result_rows,
        'issue_form': issue_form,
        'nav_modules': _dashboard_modules(ADMIN_DASHBOARD_MODULES, 'admin'),
    }
    if slug == 'library':
        context['loans'] = LibraryRecord.objects.select_related('student', 'book').all()
        context['issue_form'] = LibraryIssueForm(request.POST or None)
    return render(request, 'main/admin_module.html', context)


def admin_module_edit(request, slug, pk):
    if not _is_admin(request.user):
        return redirect('admin_login')
    module = {**_get_module(slug), 'slug': slug}
    resource = request.GET.get('resource')
    if resource == 'subjects' and slug == 'attendance':
        module.update(resource='subjects', model=Subject, fields=['name', 'code', 'semester', 'academic_year'], columns=['name', 'code', 'semester', 'academic_year'])
    elif resource == 'results' and slug == 'exams':
        module.update(resource='results', model=ExamResult, form_class=ExamResultForm, fields=['student', 'exam_name', 'subject', 'semester', 'marks_obtained', 'max_marks', 'result_date', 'published'], columns=['student', 'exam_name', 'semester', 'subject', 'marks_obtained', 'max_marks', 'result_date', 'published'])
    elif resource:
        raise Http404('Campus resource not found.')
    obj = get_object_or_404(module['model'], pk=pk)
    Form = _module_form(module)
    form = Form(request.POST or None, instance=obj)
    if request.method == 'POST' and form.is_valid():
        form.save()
        messages.success(request, 'The record has been updated.')
        return redirect('admin_module', slug=slug)
    return render(request, 'main/admin_module.html', {
        'role': 'admin', 'module': module,
        'records': _get_rows(module['model'].objects.all(), module, admin=True),
        'form': form, 'form_title': f'Edit {obj}', 'submit_label': 'Save changes',
        'student_name': request.user.get_short_name() or request.user.get_username(),
        'dashboard_url': reverse('admin_dashboard'), 'is_edit': True,
        'nav_modules': _dashboard_modules(ADMIN_DASHBOARD_MODULES, 'admin'),
    })


@require_POST
def admin_module_delete(request, slug, pk):
    if not _is_admin(request.user):
        return redirect('admin_login')
    module = {**_get_module(slug), 'slug': slug}
    resource = request.GET.get('resource')
    if resource == 'results' and slug == 'exams':
        module.update(resource='results', model=ExamResult)
    elif resource:
        raise Http404('Campus resource not found.')
    get_object_or_404(module['model'], pk=pk).delete()
    messages.success(request, 'The record has been deleted.')
    return redirect('admin_module', slug=slug)


def admin_event_registrations(request, event_id):
    if not _is_admin(request.user):
        return redirect('admin_login')
    event = get_object_or_404(CampusEvent, pk=event_id)
    registrations = event.registrations.select_related('student').all()
    return render(request, 'main/admin_event_registrations.html', {
        'event': event, 'registrations': registrations,
        'dashboard_url': reverse('admin_module', kwargs={'slug': 'events'}),
    })


@require_POST
def admin_event_registration_delete(request, registration_id):
    if not _is_admin(request.user):
        return redirect('admin_login')
    registration = get_object_or_404(EventRegistration, pk=registration_id)
    event_id = registration.event_id
    registration.delete()
    messages.success(request, 'The event registration has been removed.')
    return redirect('admin_event_registrations', event_id=event_id)


def admin_student_detail(request, student_id):
    if not _is_admin(request.user):
        return redirect('admin_login')
    student = get_object_or_404(Student, pk=student_id)
    attendance = Attendance.objects.filter(student=student).select_related('subject')
    stats = attendance.aggregate(
        total=Count('id'), present=Count('id', filter=Q(status=Attendance.PRESENT)),
    )
    total = stats['total'] or 0
    return render(request, 'main/admin_student_detail.html', {
        'student': student, 'attendance': attendance,
        'student_details': [
            ('Full Name', student.name), ('Roll Number', student.student_id),
            ('PRN Number', student.prn_number), ('Email', student.email),
            ('Mobile Number', student.mobile), ('Department', student.course),
            ('Academic Year', student.academic_year), ('Division', student.division),
        ],
        'attendance_percentage': round((stats['present'] or 0) * 100 / total, 1) if total else 0,
        'results': ExamResult.objects.filter(student=student),
        'loans': LibraryRecord.objects.filter(student=student).select_related('book'),
        'dashboard_url': reverse('admin_module', kwargs={'slug': 'students'}),
    })


@require_POST
def admin_library_return(request, loan_id):
    if not _is_admin(request.user):
        return redirect('admin_login')
    with transaction.atomic():
        loan = get_object_or_404(LibraryRecord.objects.select_for_update().select_related('book'), pk=loan_id)
        if not loan.returned:
            loan.returned = True
            loan.returned_date = date.today()
            loan.save(update_fields=['returned', 'returned_date'])
            if loan.book_id:
                LibraryBook.objects.filter(pk=loan.book_id).update(available_copies=models.F('available_copies') + 1)
            messages.success(request, 'The book has been marked as returned.')
    return redirect('admin_module', slug='library')
