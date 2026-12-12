from django.contrib import admin

from .models import (
    Attendance, CampusEvent, EventRegistration, ExamResult, ExamSchedule,
    LibraryBook, LibraryRecord, Notice, Student, Subject,
)


@admin.register(Student)
class StudentAdmin(admin.ModelAdmin):
    list_display = ('name', 'student_id', 'prn_number', 'course', 'academic_year', 'division')
    search_fields = ('name', 'student_id', 'prn_number', 'email')


@admin.register(Subject)
class SubjectAdmin(admin.ModelAdmin):
    list_display = ('code', 'name', 'semester', 'academic_year')
    search_fields = ('code', 'name')


@admin.register(Attendance)
class AttendanceAdmin(admin.ModelAdmin):
    list_display = ('student', 'subject', 'date', 'lecture_number', 'status')
    list_filter = ('status', 'date', 'subject')


@admin.register(CampusEvent)
class CampusEventAdmin(admin.ModelAdmin):
    list_display = ('title', 'category', 'event_date', 'location', 'registration_open', 'published')
    list_filter = ('published', 'registration_open', 'category')


@admin.register(EventRegistration)
class EventRegistrationAdmin(admin.ModelAdmin):
    list_display = ('student', 'event', 'registered_at')


@admin.register(ExamSchedule)
class ExamScheduleAdmin(admin.ModelAdmin):
    list_display = ('exam_name', 'subject', 'semester', 'exam_date', 'venue', 'published')
    list_filter = ('published', 'semester')


@admin.register(ExamResult)
class ExamResultAdmin(admin.ModelAdmin):
    list_display = ('student', 'exam_name', 'subject', 'marks_obtained', 'max_marks', 'published')
    list_filter = ('published', 'exam_type')


@admin.register(LibraryBook)
class LibraryBookAdmin(admin.ModelAdmin):
    list_display = ('book_id', 'title', 'author', 'total_copies', 'available_copies')
    search_fields = ('book_id', 'title', 'author', 'isbn')


@admin.register(LibraryRecord)
class LibraryRecordAdmin(admin.ModelAdmin):
    list_display = ('book_title', 'student', 'issued_date', 'due_date', 'returned')
    list_filter = ('returned',)


@admin.register(Notice)
class NoticeAdmin(admin.ModelAdmin):
    list_display = ('title', 'audience', 'is_important', 'is_published', 'posted_at')
    list_filter = ('audience', 'is_important', 'is_published')
