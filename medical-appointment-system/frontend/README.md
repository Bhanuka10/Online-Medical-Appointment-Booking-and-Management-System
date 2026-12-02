# MediBook frontend

React 19 + Vite + Tailwind CSS client of the Medical Appointment Booking and Hospital Management System.

All business data is exchanged with the backend as SOAP 1.1 XML (`src/services/soapClient.js`, `src/services/api.js`). Firebase Authentication is used only for sign-in.

```bash
cp .env.example .env
npm install
npm run dev      # http://localhost:5173
npm run build
npm run lint
```

See the [project README](../README.md) and [docs/](../docs/) for setup, architecture and testing.
