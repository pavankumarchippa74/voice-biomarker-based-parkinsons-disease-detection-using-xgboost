from django.conf import settings

def delivery(request):
    return {"local_mail_path": settings.EMAIL_FILE_PATH if settings.LOCAL_MAIL else None}
