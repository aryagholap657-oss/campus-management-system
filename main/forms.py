from django import forms
from django.contrib.auth import get_user_model, password_validation
from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import F

from .models import ExamResult, LibraryBook, LibraryRecord, Student


class AdminRegistrationForm(forms.Form):
    full_name = forms.CharField(
        label='Admin Full Name', max_length=150,
        widget=forms.TextInput(attrs={'autocomplete': 'name'}),
    )
    username = forms.CharField(
        max_length=150, widget=forms.TextInput(attrs={'autocomplete': 'username'}),
    )
    email = forms.EmailField(widget=forms.EmailInput(attrs={'autocomplete': 'email'}))
    password = forms.CharField(
        widget=forms.PasswordInput(attrs={'autocomplete': 'new-password'}),
    )
    confirm_password = forms.CharField(
        label='Confirm Password', widget=forms.PasswordInput(attrs={'autocomplete': 'new-password'}),
    )

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        User = get_user_model()
        username_field = User._meta.get_field(User.USERNAME_FIELD)
        self.fields['username'].validators.extend(username_field.validators)

    def clean_full_name(self):
        return self.cleaned_data['full_name'].strip()

    def clean_username(self):
        username = self.cleaned_data['username'].strip()
        User = get_user_model()
        if User._default_manager.filter(username__iexact=username).exists():
            raise ValidationError('That username is already in use. Choose another one.')
        return username

    def clean(self):
        cleaned = super().clean()
        password = cleaned.get('password')
        confirmation = cleaned.get('confirm_password')
        if password and confirmation and password != confirmation:
            self.add_error('confirm_password', 'The passwords do not match.')
        if password:
            User = get_user_model()
            candidate = User(
                username=cleaned.get('username', ''),
                first_name=cleaned.get('full_name', ''),
                email=cleaned.get('email', ''),
            )
            try:
                password_validation.validate_password(password, user=candidate)
            except ValidationError as error:
                self.add_error('password', error)
        return cleaned

    @transaction.atomic
    def save(self):
        User = get_user_model()
        user = User(
            username=self.cleaned_data['username'],
            first_name=self.cleaned_data['full_name'],
            email=self.cleaned_data['email'],
            is_staff=True,
        )
        user.set_password(self.cleaned_data['password'])
        user.save()
        return user


class StudentRegistrationForm(forms.ModelForm):
    password = forms.CharField(
        label='Password', widget=forms.PasswordInput(attrs={'autocomplete': 'new-password'}),
    )
    confirm_password = forms.CharField(
        label='Confirm Password', widget=forms.PasswordInput(attrs={'autocomplete': 'new-password'}),
    )

    class Meta:
        model = Student
        fields = ['name', 'student_id', 'prn_number', 'email', 'course', 'academic_year', 'division']
        labels = {
            'name': 'Full Name', 'student_id': 'Roll Number', 'course': 'Department',
        }
        widgets = {'email': forms.EmailInput(attrs={'autocomplete': 'email'})}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        for field_name in ('prn_number', 'email', 'course', 'academic_year', 'division'):
            self.fields[field_name].required = True

    def clean_name(self):
        return self.cleaned_data['name'].strip()

    def clean_student_id(self):
        student_id = self.cleaned_data['student_id'].strip()
        if Student.objects.filter(student_id__iexact=student_id).exists():
            raise ValidationError('A student is already registered with this roll number.')
        if get_user_model().objects.filter(username__iexact=student_id).exists():
            raise ValidationError('An account already uses this roll number.')
        return student_id

    def clean_prn_number(self):
        prn_number = self.cleaned_data['prn_number'].strip()
        if Student.objects.filter(prn_number__iexact=prn_number).exists():
            raise ValidationError('A student is already registered with this PRN number.')
        return prn_number

    def clean(self):
        cleaned = super().clean()
        password = cleaned.get('password')
        confirmation = cleaned.get('confirm_password')
        if password and confirmation and password != confirmation:
            self.add_error('confirm_password', 'The passwords do not match.')
        if password:
            User = get_user_model()
            user = User(
                username=cleaned.get('student_id', ''),
                first_name=cleaned.get('name', ''),
                email=cleaned.get('email', ''),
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
            username=student.student_id,
            email=student.email,
            first_name=student.name,
        )
        user.set_password(self.cleaned_data['password'])
        user.save()
        student.user = user
        student.save()
        self.save_m2m()
        return student


class StudentAdminForm(forms.ModelForm):
    password = forms.CharField(
        label='Account Password',
        required=False,
        widget=forms.PasswordInput(attrs={'autocomplete': 'new-password'}),
        help_text='Required when creating a student account. Leave blank to keep the current password.',
    )

    class Meta:
        model = Student
        fields = ['name', 'student_id', 'prn_number', 'email', 'mobile', 'course', 'academic_year', 'division']
        labels = {'student_id': 'Roll Number', 'course': 'Department'}

    def clean_password(self):
        password = self.cleaned_data.get('password')
        if (not self.instance.pk or not self.instance.user_id) and not password:
            raise ValidationError('Enter a password to create the student login account.')
        if password:
            user = self.instance.user if self.instance.user_id else get_user_model()(
                username=self.cleaned_data.get('student_id', '')
            )
            try:
                password_validation.validate_password(password, user=user)
            except ValidationError as error:
                raise error
        return password

    def clean_student_id(self):
        student_id = self.cleaned_data['student_id']
        User = get_user_model()
        users = User.objects.filter(username=student_id)
        if self.instance.user_id:
            users = users.exclude(pk=self.instance.user_id)
        if users.exists():
            raise ValidationError('A login account already uses this roll number.')
        return student_id

    @transaction.atomic
    def save(self, commit=True):
        student = super().save(commit=False)
        if not commit:
            return student
        User = get_user_model()
        user = student.user if student.user_id else User(username=student.student_id)
        user.username = student.student_id
        user.email = student.email
        user.first_name = student.name
        if self.cleaned_data.get('password'):
            user.set_password(self.cleaned_data['password'])
        user.save()
        student.user = user
        student.save()
        self.save_m2m()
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
