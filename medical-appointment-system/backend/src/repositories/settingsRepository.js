/**
 * `settings/platform` document - hospital contact details and booking rules.
 * `contactMessages` collection - messages sent through the public contact form.
 */
import { createRepository, now } from './baseRepository.js';
import { env } from '../config/env.js';

const settings = createRepository('settings');
const contactMessages = createRepository('contactMessages');
const PLATFORM_DOC = 'platform';

export const DEFAULT_SETTINGS = {
  hospitalName: 'MediBook Health',
  tagline: 'Your Health, Your Time, Your Care.',
  contactEmail: 'care@medibook.example.com',
  contactPhone: '+94 11 234 5678',
  address: '120 Hospital Road, Colombo 07, Sri Lanka',
  openingHours: 'Mon - Sat: 8:00 AM - 8:00 PM, Sun: 9:00 AM - 1:00 PM',
  maxAdvanceBookingDays: 60,
  minLeadTimeMinutes: 30,
  allowPatientRegistration: true,
};

export const settingsRepository = {
  async get() {
    const stored = await settings.get(PLATFORM_DOC);
    // The timezone is fixed by server configuration; it is reported, not editable.
    return { ...DEFAULT_SETTINGS, ...(stored || {}), timezone: env.timezone };
  },

  async update(changes) {
    const current = await settings.get(PLATFORM_DOC);
    const next = { ...DEFAULT_SETTINGS, ...(current || {}), ...changes, updatedAt: now() };
    delete next.timezone;
    await settings.set(PLATFORM_DOC, next);
    return this.get();
  },

  async addContactMessage({ fullName, email, subject, message }) {
    const ref = contactMessages.collection.doc();
    await ref.set({ messageId: ref.id, fullName, email, subject, message, createdAt: now() });
    return ref.id;
  },
};
