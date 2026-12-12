from django import forms
from django.contrib.auth import get_user_model, password_validation
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.db.models import F
from django.utils.crypto import get_random_string

from .models import (
    Attendance, CampusEvent, ExamResult, ExamSchedule, LibraryBook,
    LibraryRecord, Student,
)


class StudentRegistrationForm(forms.ModelForm):
    password = forms.CharField(
        label='Password', widget=forms.PasswordInput(attrs={'autocomplete': 'new-password'}),
    )

    class Meta:
        model = Student
        fields = ['name', 'student_id']
        labels = {
            'name': 'Name', 'student_id': 'Roll Number',
        }

    def clean_name(self):
        return self.cleaned_data['name'].strip()

    def clean_student_id(self):
        return self.cleaned_data['student_id'].strip()

    def clean(self):
        cleaned = super().clean()
        name = cleaned.get('name')
        student_id = cleaned.get('student_id')
        if name and student_id and Student.objects.filter(
            name__iexact=name, student_id__iexact=student_id, user__isnull=False,
        ).exists():
            raise ValidationError('A student with this name and roll number is already registered.')
        password = cleaned.get('password')
        if password:
            User = get_user_model()
            user = User(
                username='student-validation',
                first_name=cleaned.get('name', ''),
            )
            try:
                password_validation.validate_password(password, user=user)
            except ValidationError as error:
                self.add_error('password', error)
        return cleaned

    @transaction.atomic
    def save(self, commit=True):
        if not commit:
            return super().save(commit=False)
        name = self.cleaned_data['name']
        student_id = self.cleaned_data['student_id']
        student = Student.objects.select_for_update().filter(
            name__iexact=name, student_id__iexact=student_id,
        ).order_by('pk').first()
        if student and student.user_id:
            raise IntegrityError('A student with this name and roll number is already registered.')
        if student is None:
            student = super().save(commit=False)
        else:
            student.name = name
            student.student_id = student_id
        User = get_user_model()
        user = User(
            username=f'student-{get_random_string(32)}',
            first_name=student.name,
        )
        user.set_password(self.cleaned_data['password'])
        user.save()
        student.user = user
        student.save()
        return student


class StudentAdminForm(forms.ModelForm):
    class Meta:
        model = Student
        fields = [
            'prn_number', 'name', 'student_id', 'course', 'academic_year', 'year',
            'division', 'email', 'mobile', 'admission_date', 'address',
        ]
        labels = {
            'prn_number': 'Student ID (PRN)', 'name': 'Full Name',
            'student_id': 'Roll Number', 'course': 'Department',
        }
        widgets = {'admission_date': forms.DateInput(attrs={'type': 'date'})}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields['prn_number'].required = True

    def clean_student_id(self):
        return self.cleaned_data['student_id'].strip()

    def clean_prn_number(self):
        prn_number = self.cleaned_data['prn_number'].strip()
        if Student.objects.filter(prn_number__iexact=prn_number).exclude(pk=self.instance.pk).exists():
            raise ValidationError('This Student ID is already in use.')
        return prn_number

    @transaction.atomic
    def save(self, commit=True):
        student = super().save(commit=False)
        if not commit:
            return student
        student.save()
        self.save_m2m()
        if student.user_id:
            student.user.email = student.email
            student.user.first_name = student.name
            student.user.save(update_fields=['email', 'first_name'])
        return student


class AttendanceStudentChoiceField(forms.ModelChoiceField):
    def label_from_instance(self, student):
        student_id = student.prn_number or f'Record #{student.pk}'
        department = student.course or 'Department not set'
        year = student.academic_year or 'Year not set'
        study_year = student.year or 'Study year not set'
        division = student.division or 'Division not set'
        return (
            f'{student.name} · ID {student_id} · Roll {student.student_id} · '
            f'{department} · {year} · {study_year} · Division {division}'
        )


class AttendanceAdminForm(forms.ModelForm):
    student = AttendanceStudentChoiceField(queryset=Student.objects.none(), label='Student')

    class Meta:
        model = Attendance
        fields = ['student', 'subject', 'date', 'lecture_number', 'status']
        widgets = {'date': forms.DateInput(attrs={'type': 'date'})}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields['student'].queryset = Student.objects.order_by(
            'course', 'academic_year', 'division', 'name', 'pk',
        )


class CampusEventForm(forms.ModelForm):
    class Meta:
        model = CampusEvent
        fields = [
            'title', 'category', 'description', 'event_date', 'event_time', 'end_time',
            'location', 'organizer', 'faculty_coordinator', 'registration_deadline',
            'max_participants', 'registration_open', 'published',
        ]
        widgets = {
            'event_date': forms.DateInput(attrs={'type': 'date'}),
            'event_time': forms.TimeInput(attrs={'type': 'time'}),
            'end_time': forms.TimeInput(attrs={'type': 'time'}),
            'registration_deadline': forms.DateInput(attrs={'type': 'date'}),
        }

    def clean(self):
        cleaned = super().clean()
        event_date = cleaned.get('event_date')
        event_time = cleaned.get('event_time')
        end_time = cleaned.get('end_time')
        registration_deadline = cleaned.get('registration_deadline')
        if event_date and registration_deadline and registration_deadline > event_date:
            self.add_error('registration_deadline', 'The registration deadline cannot be after the event date.')
        if event_time and end_time and end_time <= event_time:
            self.add_error('end_time', 'The end time must be after the start time.')
        return cleaned


class ExamScheduleForm(forms.ModelForm):
    class Meta:
        model = ExamSchedule
        fields = [
            'exam_name', 'exam_type', 'academic_year', 'semester', 'subject',
            'exam_date', 'exam_time', 'venue', 'max_marks', 'published',
        ]
        widgets = {
            'exam_date': forms.DateInput(attrs={'type': 'date'}),
            'exam_time': forms.TimeInput(attrs={'type': 'time'}),
        }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields['exam_name'].required = True
        self.fields['exam_type'].required = True
        self.fields['academic_year'].required = True

    def clean_max_marks(self):
        max_marks = self.cleaned_data['max_marks']
        if max_marks <= 0:
            raise ValidationError('Maximum marks must be greater than zero.')
        return max_marks


class StudentProfileForm(forms.ModelForm):
    class Meta:
        model = Student
        fields = ['name', 'email', 'mobile']

    @transaction.atomic
    def save(self, commit=True):
        student = super().save(commit=commit)
        if commit and student.user_id:
            user = student.user
            user.email = student.email
            user.first_name = student.name
            user.save(update_fields=['email', 'first_name'])
        return student


class LibraryIssueForm(forms.ModelForm):
    student = AttendanceStudentChoiceField(queryset=Student.objects.none(), label='Student')

    class Meta:
        model = LibraryRecord
        fields = ['student', 'book', 'issued_date', 'due_date']
        widgets = {
            'issued_date': forms.DateInput(attrs={'type': 'date'}),
            'due_date': forms.DateInput(attrs={'type': 'date'}),
        }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields['student'].queryset = Student.objects.order_by(
            'course', 'academic_year', 'division', 'name', 'pk',
        )

    def clean(self):
        cleaned = super().clean()
        book = cleaned.get('book')
        issued_date = cleaned.get('issued_date')
        due_date = cleaned.get('due_date')
        if issued_date and due_date and due_date < issued_date:
            self.add_error('due_date', 'The due date must be on or after the issue date.')
        if book and book.available_copies < 1:
            self.add_error('book', 'This book currently has no available copies.')
        student = cleaned.get('student')
        if student and book and LibraryRecord.objects.filter(
            student=student, book=book, returned=False,
        ).exists():
            self.add_error('book', 'This student already has an active loan for this book.')
        return cleaned

    @transaction.atomic
    def save(self, commit=True):
        if not commit:
            return super().save(commit=False)
        book = LibraryBook.objects.select_for_update().get(pk=self.cleaned_data['book'].pk)
        if book.available_copies < 1:
            raise ValidationError('This book currently has no available copies.')
        already_issued = LibraryRecord.objects.select_for_update().filter(
            student=self.cleaned_data['student'], book=book, returned=False,
        ).exists()
        if already_issued:
            raise ValidationError('This student already has an active loan for this book.')
        record = super().save(commit=False)
        record.book = book
        record.book_title = book.title
        record.author = book.author
        record.save()
        book.available_copies = F('available_copies') - 1
        book.save(update_fields=['available_copies'])
        return record


class LibraryBookForm(forms.ModelForm):
    class Meta:
        model = LibraryBook
        fields = [
            'book_id', 'title', 'author', 'isbn', 'category', 'publisher',
            'publication_year', 'total_copies', 'shelf_number',
        ]

    def clean(self):
        cleaned = super().clean()
        total = cleaned.get('total_copies')
        active_loans = self.instance.loans.filter(returned=False).count() if self.instance.pk else 0
        if total is not None and total < active_loans:
            self.add_error('total_copies', f'There are already {active_loans} copies on loan.')
        return cleaned

    @transaction.atomic
    def save(self, commit=True):
        book = super().save(commit=False)
        if not commit:
            return book
        active_loans = book.loans.filter(returned=False).count() if book.pk else 0
        if book.total_copies < active_loans:
            raise ValidationError(f'There are already {active_loans} copies on loan.')
        book.available_copies = book.total_copies - active_loans
        book.save()
        self.save_m2m()
        return book


class ExamResultForm(forms.ModelForm):
    student = AttendanceStudentChoiceField(queryset=Student.objects.none(), label='Student')

    class Meta:
        model = ExamResult
        fields = [
            'student', 'exam_name', 'exam_type', 'academic_year', 'subject', 'semester',
            'marks_obtained', 'max_marks', 'result_date', 'published',
        ]
        widgets = {'result_date': forms.DateInput(attrs={'type': 'date'})}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields['student'].queryset = Student.objects.order_by(
            'course', 'academic_year', 'division', 'name', 'pk',
        )
        self.fields['subject'].required = True
        self.fields['exam_type'].required = True
        self.fields['academic_year'].required = True

    def clean(self):
        cleaned = super().clean()
        marks = cleaned.get('marks_obtained')
        maximum = cleaned.get('max_marks')
        if maximum is not None and maximum <= 0:
            self.add_error('max_marks', 'Maximum marks must be greater than zero.')
        if marks is not None and marks < 0:
            self.add_error('marks_obtained', 'Marks cannot be negative.')
        if marks is not None and maximum is not None and marks > maximum:
            self.add_error('marks_obtained', 'Marks cannot exceed the maximum marks.')
        return cleaned
