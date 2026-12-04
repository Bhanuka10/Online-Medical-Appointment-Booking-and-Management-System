# Frequently Asked Questions
## Do I need a Firebase account to run the project?
No. The default setup uses the Firebase Emulator Suite, which runs on your
computer.
## What are the demo login details?
On the emulator, every demo account uses the password `Demo@12345`.
For example, the admin account is `admin@medibook.example.com`.
## Can two patients book the same time slot?
No. The backend checks every booking inside a database transaction and
prevents double booking.
## Who can create doctor accounts?
Only an administrator. Patients register themselves, but doctors are added by
an admin.
## Which timezone does the system use?
All dates and times use the Asia/Colombo timezone.
## Why does the frontend use SOAP instead of REST?
The module requires SOAP web services. All business operations go through the
SOAP service,
and the browser never reads or writes the database directly.
## How do I reset the demo data?
Run this command in the `medical-appointment-system` folder:
npm run seed -- --reset