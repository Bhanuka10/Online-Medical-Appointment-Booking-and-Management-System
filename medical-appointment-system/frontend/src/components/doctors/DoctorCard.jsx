import { motion } from 'framer-motion';
import { Banknote, Briefcase, CalendarDays, GraduationCap } from 'lucide-react';
import { Avatar, Badge, Button } from '../common';
import { useBookingLink } from '../../hooks/useBookingLink';
import { summarizeWorkingDays } from '../../utils/constants';
import { dayCodeOf, formatCurrency, todayInZone } from '../../utils/format';

/** "Available today" when today is one of the doctor's working days. */
export function availabilityOf(doctor) {
  const days = doctor.workingDays || [];
  if (days.length === 0) return { label: 'Schedule not published', tone: 'slate' };
  if (days.includes(dayCodeOf(todayInZone()))) return { label: 'Available today', tone: 'green' };
  return { label: `Available ${summarizeWorkingDays(days)}`, tone: 'blue' };
}

/**
 * Doctor summary card for directories.
 * `profileTo` is the link of the "View profile" button (public or in-dashboard profile).
 */
export function DoctorCard({ doctor, profileTo = `/doctors/${doctor.doctorId}` }) {
  const bookingLink = useBookingLink();
  const booking = bookingLink(doctor.doctorId);
  const availability = availabilityOf(doctor);

  return (
    <motion.article
      className="flex h-full flex-col rounded-2xl border border-line bg-white p-5 shadow-card transition-shadow hover:shadow-raised"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -3 }}
      transition={{ duration: 0.2 }}
    >
      <div className="flex items-start gap-4">
        <Avatar name={doctor.fullName} src={doctor.profileImage} size="lg" square />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-semibold">{doctor.fullName}</h3>
          <p className="mt-0.5 text-sm font-medium text-primary-600">{doctor.specializationName || 'General practice'}</p>
          <Badge tone={availability.tone} dot className="mt-2">
            {availability.label}
          </Badge>
        </div>
      </div>

      <dl className="mt-5 space-y-2.5 text-sm text-slate-600">
        <div className="flex items-start gap-2.5">
          <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <dt className="sr-only">Qualifications</dt>
          <dd className="line-clamp-1">{doctor.qualifications}</dd>
        </div>
        <div className="flex items-center gap-2.5">
          <Briefcase className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <dt className="sr-only">Experience</dt>
          <dd>{doctor.experience} years of experience</dd>
        </div>
        <div className="flex items-center gap-2.5">
          <CalendarDays className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <dt className="sr-only">Working days</dt>
          <dd>{summarizeWorkingDays(doctor.workingDays)}</dd>
        </div>
        <div className="flex items-center gap-2.5">
          <Banknote className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <dt className="sr-only">Consultation fee</dt>
          <dd>
            <span className="font-semibold text-ink">{formatCurrency(doctor.consultationFee)}</span> per consultation
          </dd>
        </div>
      </dl>

      <div className="mt-auto grid grid-cols-2 gap-2.5 pt-5">
        <Button to={profileTo} variant="outline" fullWidth>
          View profile
        </Button>
        {booking ? (
          <Button to={booking.to} state={booking.state} fullWidth>
            Book now
          </Button>
        ) : (
          <Button fullWidth disabled title="Only patient accounts can book appointments">
            Book now
          </Button>
        )}
      </div>
    </motion.article>
  );
}
