from django import forms
from django.contrib.auth import get_user_model, password_validation
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import F
from django.utils.crypto import get_random_string

from .models import ExamResult, LibraryBook, LibraryRecord, Student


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
            name__iexact=name, student_id__iexact=student_id,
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
        student = super().save(commit=False)
        if not commit:
            return student
        User = get_user_model()
        user = User(
            username=f'student-{get_random_string(32)}',
            first_name=student.name,
        )
        user.set_password(self.cleaned_data['password'])
        user.save()
        student.user = user
        student.save()
        self.save_m2m()
        return student


class StudentAdminForm(forms.ModelForm):
    class Meta:
        model = Student
        fields = ['name', 'student_id', 'prn_number', 'email', 'mobile', 'course', 'academic_year', 'division']
        labels = {'student_id': 'Roll Number', 'course': 'Department'}

    def clean_student_id(self):
        return self.cleaned_data['student_id'].strip()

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


class StudentProfileForm(forms.ModelForm):
    class Meta:
        model = Student
        fields = ['name', 'student_id', 'prn_number', 'email', 'mobile', 'course', 'academic_year', 'division']
        labels = {'student_id': 'Roll Number', 'course': 'Department'}
        widgets = {'student_id': forms.TextInput(attrs={'readonly': True})}

    def clean_student_id(self):
        return self.instance.student_id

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
    class Meta:
        model = LibraryRecord
        fields = ['student', 'book', 'issued_date', 'due_date']
        widgets = {
            'issued_date': forms.DateInput(attrs={'type': 'date'}),
            'due_date': forms.DateInput(attrs={'type': 'date'}),
        }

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
        fields = ['book_id', 'title', 'author', 'total_copies']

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
    class Meta:
        model = ExamResult
        fields = ['student', 'exam_name', 'subject', 'semester', 'marks_obtained', 'max_marks', 'result_date', 'published']
        widgets = {'result_date': forms.DateInput(attrs={'type': 'date'})}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields['subject'].required = True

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
