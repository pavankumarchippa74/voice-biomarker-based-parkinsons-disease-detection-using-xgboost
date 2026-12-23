# Voice Biomarker Based Parkinson's Disease Detection Using XGBoost

Django educational project for uploading voice samples, recording audio in a browser and exploring model results. It includes account verification, history and PDF reports. The predictions are experimental and have not been clinically validated. Do not use them for diagnosis or treatment.

## Local setup on Windows

Install Python 3.11 and FFmpeg. Make sure ffmpeg is on PATH. Run these commands in PowerShell from the project folder.

~~~powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python -c "import secrets; open('.env','x').write('DJANGO_SECRET_KEY='+secrets.token_urlsafe(64))"
.\.venv\Scripts\python manage.py migrate
.\.venv\Scripts\python manage.py runserver 8001
~~~

Open http://127.0.0.1:8001/ and create an account. With no SMTP credentials configured, Django writes verification messages to .local-mail. Open the link in the newest message for your address. Keep these messages private.

The included model files support inference. Raw datasets, uploaded recordings, account records, local mail and environment secrets are excluded. The supplied training scripts require separate training inputs and dependencies. Only load trusted model files. This configuration is for local development.

## Attribution

The supplied project documentation references [shivaganesh22/parkinson](https://github.com/shivaganesh22/parkinson). Check redistribution permissions before publishing code, assets or model weights.
