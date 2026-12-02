import { Baby, Bone, Brain, Ear, Eye, HeartPulse, ScanFace, Stethoscope } from 'lucide-react';

/** Icon names stored on specializations (see ManageSpecializations) mapped to icons. */
export const SPECIALIZATION_ICONS = {
  'heart-pulse': HeartPulse,
  'scan-face': ScanFace,
  brain: Brain,
  baby: Baby,
  bone: Bone,
  stethoscope: Stethoscope,
  ear: Ear,
  eye: Eye,
};

export const SPECIALIZATION_ICON_OPTIONS = [
  { value: 'stethoscope', label: 'Stethoscope (general)' },
  { value: 'heart-pulse', label: 'Heart' },
  { value: 'brain', label: 'Brain' },
  { value: 'baby', label: 'Child' },
  { value: 'bone', label: 'Bone' },
  { value: 'scan-face', label: 'Skin / face' },
  { value: 'ear', label: 'Ear' },
  { value: 'eye', label: 'Eye' },
];

/** Falls back to a stethoscope for unknown names. */
export function SpecializationIcon({ name, className }) {
  const Icon = SPECIALIZATION_ICONS[name] || Stethoscope;
  return <Icon className={className} aria-hidden="true" />;
}
