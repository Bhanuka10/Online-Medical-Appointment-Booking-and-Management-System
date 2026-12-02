import { useCallback } from 'react';
import { useAuth } from './useAuth';

/**
 * Where a "Book appointment" button should lead for the current visitor.
 *
 *   const bookingLink = useBookingLink();
 *   <Button {...bookingLink(doctor.doctorId)}>Book appointment</Button>
 *
 * - patient:           the booking page inside the patient dashboard
 * - not signed in:     the sign-in page, which then continues to the booking page
 * - doctor / admin:    null (staff accounts cannot book appointments)
 */
export function useBookingLink() {
  const { user } = useAuth();
  return useCallback(
    (doctorId, { date, time } = {}) => {
      const params = new URLSearchParams({ doctorId });
      if (date) params.set('date', date);
      if (time) params.set('time', time);
      const target = `/patient/book?${params}`;
      if (!user) return { to: '/login', state: { from: target } };
      if (user.role === 'patient') return { to: target };
      return null;
    },
    [user],
  );
}
