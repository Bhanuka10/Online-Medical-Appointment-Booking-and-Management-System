import { useEffect, useState } from 'react';
import { adminApi } from '../services/api';

/** Shown until the real settings arrive (and if the backend cannot be reached). */
export const FALLBACK_SETTINGS = {
  hospitalName: 'MediBook Health',
  tagline: 'Your Health, Your Time, Your Care.',
  contactEmail: 'care@medibook.example.com',
  contactPhone: '+94 11 234 5678',
  address: '120 Hospital Road, Colombo 07, Sri Lanka',
  openingHours: 'Mon - Sat: 8:00 AM - 8:00 PM, Sun: 9:00 AM - 1:00 PM',
  timezone: 'Asia/Colombo',
  maxAdvanceBookingDays: 60,
  minLeadTimeMinutes: 30,
  allowPatientRegistration: true,
};

// Loaded once per page load and shared by every component that needs it.
let cached = null;
let pending = null;
const subscribers = new Set();

function load() {
  if (!pending) {
    pending = adminApi
      .settings()
      .then((response) => {
        cached = { ...FALLBACK_SETTINGS, ...response.settings };
        subscribers.forEach((notify) => notify(cached));
      })
      .catch(() => {
        pending = null; // try again next time a component mounts
      });
  }
}

/** Call after the administrator saves new settings. */
export function setPlatformSettings(settings) {
  cached = { ...FALLBACK_SETTINGS, ...settings };
  subscribers.forEach((notify) => notify(cached));
}

/** Hospital contact details and booking rules (GetPlatformSettings). */
export function usePlatformSettings() {
  const [settings, setSettings] = useState(cached || FALLBACK_SETTINGS);
  useEffect(() => {
    subscribers.add(setSettings);
    if (cached) setSettings(cached);
    else load();
    return () => subscribers.delete(setSettings);
  }, []);
  return settings;
}
