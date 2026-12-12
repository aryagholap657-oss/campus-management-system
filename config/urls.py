"""
URL configuration for config project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.1/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path, re_path
from main import api, views

urlpatterns = [
    path('admin/', admin.site.urls),
    re_path(r'^(?:student/(?:login|register|dashboard|profile|modules/[^/]+)|campus-admin/(?:login|dashboard|reports|modules/[^/]+))(?:/)?$', views.react_app),
    path('', views.react_app, name='home'),
    path('arya/', views.react_app, name='react_home'),
    path('legacy/', views.home, name='legacy_home'),
    path('student/login/', views.student_login, name='student_login'),
    path('student/register/', views.student_register, name='student_register'),
    path('student/dashboard/', views.student_dashboard, name='student_dashboard'),
    path('student/logout/', views.student_logout, name='student_logout'),
    path('student/modules/<slug:slug>/', views.student_module, name='student_module'),
    path('student/events/<int:event_id>/register/', views.event_register, name='event_register'),
    path('campus-admin/login/', views.admin_login, name='admin_login'),
    path('campus-admin/dashboard/', views.admin_dashboard, name='admin_dashboard'),
    path('campus-admin/logout/', views.admin_logout, name='admin_logout'),
    path('campus-admin/modules/<slug:slug>/', views.admin_module, name='admin_module'),
    path('campus-admin/modules/<slug:slug>/<int:pk>/edit/', views.admin_module_edit, name='admin_module_edit'),
    path('campus-admin/modules/<slug:slug>/<int:pk>/delete/', views.admin_module_delete, name='admin_module_delete'),
    path('campus-admin/events/<int:event_id>/registrations/', views.admin_event_registrations, name='admin_event_registrations'),
    path('campus-admin/event-registrations/<int:registration_id>/delete/', views.admin_event_registration_delete, name='admin_event_registration_delete'),
    path('campus-admin/students/<int:student_id>/', views.admin_student_detail, name='admin_student_detail'),
    path('campus-admin/library/loans/<int:loan_id>/return/', views.admin_library_return, name='admin_library_return'),
    path('app/', views.react_app, name='react_app'),
    path('api/public/highlights/', api.api_public_highlights, name='api_public_highlights'),
    path('api/session/', api.api_session, name='api_session'),
    path('api/admin/overview/', api.api_admin_overview, name='api_admin_overview'),
    path('api/auth/<slug:action>/', api.api_auth, name='api_auth'),
    path('api/<slug:role>/modules/<slug:slug>/', api.api_module, name='api_module'),
    path('api/<slug:role>/modules/<slug:slug>/<int:pk>/', api.api_record, name='api_record'),
    path('api/<slug:role>/modules/<slug:slug>/<slug:action>/', api.api_action, name='api_action'),
    path('api/<slug:role>/modules/<slug:slug>/<slug:action>/<int:pk>/', api.api_action, name='api_action_detail'),
]
