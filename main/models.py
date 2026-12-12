from decimal import Decimal

from django.conf import settings
from django.db import models
from django.db.models import F, Q
from django.utils import timezone


class Student(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='student_profile',
    )
    name = models.CharField(max_length=120, verbose_name='Full Name')
    student_id = models.CharField(max_length=30, verbose_name='Roll Number')
    prn_number = models.CharField(max_length=40, unique=True, null=True, blank=True, verbose_name='PRN Number')
    email = models.EmailField(blank=True)
    mobile = models.CharField(max_length=20, blank=True, verbose_name='Mobile Number')
    course = models.CharField(max_length=120, blank=True, verbose_name='Department')
    academic_year = models.CharField(max_length=30, blank=True)
    year = models.CharField(max_length=30, blank=True, default='')
    division = models.CharField(max_length=30, blank=True)
    admission_date = models.DateField(null=True, blank=True)
    address = models.TextField(blank=True, default='')

    class Meta:
        ordering = ['name']
        verbose_name = 'student'
        verbose_name_plural = 'students'

    def __str__(self):
        return f'{self.name} ({self.student_id})'

    @property
    def profile_completion(self):
        fields = [self.name, self.student_id, self.prn_number, self.email, self.mobile,
                  self.course, self.academic_year, self.division]
        completed = sum(bool(value and str(value).strip()) for value in fields)
        return round(completed * 100 / len(fields))


class Subject(models.Model):
    name = models.CharField(max_length=120, verbose_name='Subject Name')
    code = models.CharField(max_length=30, unique=True, verbose_name='Subject Code')
    semester = models.CharField(max_length=30)
    academic_year = models.CharField(max_length=30)

    class Meta:
        ordering = ['semester', 'name']

    def __str__(self):
        return f'{self.name} ({self.code})'


class Attendance(models.Model):
    PRESENT = 'present'
    ABSENT = 'absent'
    STATUS_CHOICES = [(PRESENT, 'Present'), (ABSENT, 'Absent')]

    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name='attendance_records')
    subject = models.ForeignKey(Subject, db_column='subject_fk_id', on_delete=models.CASCADE, related_name='attendance_records')
    date = models.DateField(verbose_name='Lecture Date')
    lecture_number = models.PositiveSmallIntegerField(default=1, verbose_name='Lecture Number')
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default=PRESENT)

    class Meta:
        ordering = ['-date', 'subject__name', 'student__name']
        constraints = [
            models.UniqueConstraint(
                fields=['student', 'subject', 'date', 'lecture_number'],
                name='unique_student_subject_lecture',
            ),
        ]

    def __str__(self):
        return f'{self.student} — {self.subject} — {self.date}'


class CampusEvent(models.Model):
    title = models.CharField(max_length=160, verbose_name='Event Name')
    category = models.CharField(max_length=80, blank=True, default='')
    event_date = models.DateField()
    event_time = models.TimeField(null=True, blank=True, verbose_name='Time')
    end_time = models.TimeField(null=True, blank=True)
    location = models.CharField(max_length=160, blank=True, verbose_name='Venue')
    description = models.TextField(blank=True)
    organizer = models.CharField(max_length=120, blank=True, default='')
    faculty_coordinator = models.CharField(max_length=120, blank=True, default='')
    registration_deadline = models.DateField(null=True, blank=True)
    max_participants = models.PositiveIntegerField(null=True, blank=True)
    registration_open = models.BooleanField(default=True)
    published = models.BooleanField(default=True)

    class Meta:
        ordering = ['event_date', 'event_time', 'title']

    def __str__(self):
        return self.title

    @property
    def status(self):
        if not self.published:
            return 'Draft'
        today = timezone.localdate()
        if self.event_date < today:
            return 'Completed'
        if self.event_date > today:
            return 'Upcoming'
        now = timezone.localtime().time()
        if self.event_time and now < self.event_time:
            return 'Upcoming'
        if self.end_time and now >= self.end_time:
            return 'Completed'
        return 'Ongoing'


class EventRegistration(models.Model):
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name='event_registrations')
    event = models.ForeignKey(CampusEvent, on_delete=models.CASCADE, related_name='registrations')
    registered_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['-registered_at']
        constraints = [
            models.UniqueConstraint(fields=['student', 'event'], name='unique_student_event_registration'),
        ]

    def __str__(self):
        return f'{self.student} — {self.event}'


class ExamSchedule(models.Model):
    exam_name = models.CharField(max_length=120, blank=True, default='', verbose_name='Examination Name')
    exam_type = models.CharField(max_length=60, blank=True, default='')
    academic_year = models.CharField(max_length=30, blank=True, default='')
    semester = models.CharField(max_length=30)
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name='exam_schedules')
    exam_date = models.DateField()
    exam_time = models.TimeField()
    venue = models.CharField(max_length=160)
    max_marks = models.DecimalField(max_digits=7, decimal_places=2, default=100)
    published = models.BooleanField(default=True)

    class Meta:
        ordering = ['exam_date', 'exam_time', 'subject__name']

    def __str__(self):
        return f'{self.subject.name} — {self.semester} — {self.exam_date}'


class ExamResult(models.Model):
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name='exam_results')
    exam_name = models.CharField(max_length=120)
    exam_type = models.CharField(max_length=60, blank=True, default='')
    academic_year = models.CharField(max_length=30, blank=True, default='')
    subject = models.ForeignKey(Subject, db_column='subject_ref_id', on_delete=models.CASCADE, related_name='exam_results')
    marks_obtained = models.DecimalField(max_digits=7, decimal_places=2)
    max_marks = models.DecimalField(max_digits=7, decimal_places=2, default=100)
    result_date = models.DateField()
    semester = models.CharField(max_length=30, blank=True)
    published = models.BooleanField(default=False)

    class Meta:
        ordering = ['-result_date', 'exam_name', 'subject']
        constraints = [
            models.CheckConstraint(condition=Q(max_marks__gt=0), name='exam_max_marks_positive'),
            models.CheckConstraint(condition=Q(marks_obtained__gte=0), name='exam_marks_nonnegative'),
            models.CheckConstraint(condition=Q(marks_obtained__lte=F('max_marks')), name='exam_marks_not_over_max'),
        ]

    def __str__(self):
        return f'{self.exam_name} — {self.subject.name} ({self.student})'

    @property
    def percentage(self):
        if not self.max_marks:
            return Decimal('0')
        return (self.marks_obtained / self.max_marks * 100).quantize(Decimal('0.01'))

    @property
    def grade(self):
        if not self.max_marks:
            return 'F'
        percentage = self.marks_obtained * 100 / self.max_marks
        if percentage >= Decimal('90'):
            return 'A'
        if percentage >= Decimal('80'):
            return 'B'
        if percentage >= Decimal('70'):
            return 'C'
        if percentage >= Decimal('60'):
            return 'D'
        return 'F'


class LibraryBook(models.Model):
    book_id = models.CharField(max_length=40, unique=True, verbose_name='Book ID')
    title = models.CharField(max_length=180, verbose_name='Book Name')
    author = models.CharField(max_length=120)
    category = models.CharField(max_length=80, blank=True, default='')
    isbn = models.CharField(max_length=20, blank=True, default='')
    publisher = models.CharField(max_length=120, blank=True, default='')
    publication_year = models.PositiveSmallIntegerField(null=True, blank=True)
    total_copies = models.PositiveIntegerField(default=1)
    available_copies = models.PositiveIntegerField(default=1)
    shelf_number = models.CharField(max_length=40, blank=True, default='')

    class Meta:
        ordering = ['title', 'author']
        constraints = [
            models.CheckConstraint(condition=Q(available_copies__lte=F('total_copies')), name='library_available_not_over_total'),
        ]

    def __str__(self):
        return f'{self.title} ({self.book_id})'

    @property
    def is_available(self):
        return self.available_copies > 0

    @property
    def status(self):
        return 'Available' if self.is_available else 'Unavailable'


class LibraryRecord(models.Model):
    student = models.ForeignKey(Student, on_delete=models.CASCADE, related_name='library_records')
    book = models.ForeignKey(LibraryBook, null=True, blank=True, on_delete=models.SET_NULL, related_name='loans')
    book_title = models.CharField(max_length=180)
    author = models.CharField(max_length=120, blank=True)
    issued_date = models.DateField()
    due_date = models.DateField()
    returned = models.BooleanField(default=False)
    returned_date = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ['due_date', 'book_title']

    def __str__(self):
        return f'{self.book_title} — {self.student}'


class Notice(models.Model):
    title = models.CharField(max_length=180, verbose_name='Notice Title')
    message = models.TextField(verbose_name='Description')
    posted_at = models.DateTimeField(default=timezone.now, verbose_name='Publication Date')
    audience = models.CharField(
        max_length=20,
        choices=[('all', 'Everyone'), ('students', 'Students')],
        default='all',
    )
    is_important = models.BooleanField(default=False)
    is_published = models.BooleanField(default=False)

    class Meta:
        ordering = ['-is_important', '-posted_at']

    def __str__(self):
        return self.title
