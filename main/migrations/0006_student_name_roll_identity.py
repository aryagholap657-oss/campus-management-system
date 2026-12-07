from django.db import migrations, models
from django.db.models.functions import Lower


class Migration(migrations.Migration):

    dependencies = [
        ('main', '0005_remove_examresult_legacy_subject_name_and_more'),
    ]

    operations = [
        migrations.AlterField(
            model_name='student',
            name='student_id',
            field=models.CharField(max_length=30, verbose_name='Roll Number'),
        ),
        migrations.AddConstraint(
            model_name='student',
            constraint=models.UniqueConstraint(
                Lower('name'), Lower('student_id'), name='unique_student_name_roll',
            ),
        ),
    ]
