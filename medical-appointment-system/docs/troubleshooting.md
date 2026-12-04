# Troubleshooting

Solutions to common problems when running MediBook locally.

## `npm` is not recognized

Node.js is not installed or not on the PATH. Install Node.js 20 or newer and restart the terminal.

## The emulators do not start

- Make sure Java 11 or newer is installed:

`java -version`

- If Java is installed but not found, set the `JAVA_HOME` environment variable.

## The seed script says the database is not empty

The demo data is already loaded. To load it again from the beginning, run:

`npm run seed -- --reset`

## The frontend cannot connect to the backend

- Check that the backend is running:

`http://localhost:5050/health`

- Check that `VITE_SOAP_ENDPOINT` in `frontend/.env` points to the correct URL.

## Port already in use

Another program is using port 5050 or 5173. Close the other program or change the `PORT` value in `backend/.env`.

## Login fails with the demo accounts

Make sure the emulators are running and the seed script has been run.
