// Shared domain constants for My Job Manager.
// Fixed decisions from instruction.md must not be made editable at runtime.

const APP_NAME = 'My Job Manager';
const APP_VERSION = '1.0.0';
const DEFAULT_HOST = '127.0.0.1';
const DEFAULT_PORT = 4321;
const CURRENCY_CODE = 'INR';
const CURRENCY_SYMBOL = '₹';

// Exactly 7 fixed pipeline stages in order.
const PIPELINE_STAGES = [
  'Saved / Interested',
  'Preparing to apply',
  'Applied',
  'Follow-up pending',
  'Interview',
  'Offer received',
  'Rejected',
];

// Active stages exclude terminal outcomes (Offer received, Rejected).
const ACTIVE_STAGES = [
  'Saved / Interested',
  'Preparing to apply',
  'Applied',
  'Follow-up pending',
  'Interview',
];

// Initial configurable job / internship categories.
const DEFAULT_JOB_TYPES = [
  'Internship',
  'Full-time',
  'Part-time',
  'Contract',
  'Apprenticeship',
  'Graduate / Trainee Program',
  'Freelance',
];

// Exactly 2 wishlist priority levels, no default.
const WISHLIST_PRIORITIES = ['Important', 'Normal'];

// Compensation periods.
const COMPENSATION_PERIODS = ['monthly', 'annual'];

// File upload rules.
const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB

const ALLOWED_ATTACHMENT_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg', '.txt'];
const PDF_ONLY_EXTENSIONS = ['.pdf'];

const FILE_CATEGORIES = {
  RESUME: 'resumes',
  OFFER: 'offers',
  COMMUNICATION: 'communications',
  ATTACHMENT: 'attachments',
};

// Default settings values.
const DEFAULT_SETTINGS = {
  theme: 'system', // 'light' | 'dark' | 'system'
  default_follow_up_interval_days: 7,
  notifications_enabled: true,
  daily_notification_time: '10:00',
  follow_up_advance_days: 2,
  deadline_advance_days: 3,
  offer_deadline_advance_days: 3,
};

const PAGE_SIZE_DEFAULT = 50;

const CSRF_HEADER_NAME = 'x-jobmanager-request';
const CSRF_HEADER_VALUE = '1';

module.exports = {
  APP_NAME,
  APP_VERSION,
  DEFAULT_HOST,
  DEFAULT_PORT,
  CURRENCY_CODE,
  CURRENCY_SYMBOL,
  PIPELINE_STAGES,
  ACTIVE_STAGES,
  DEFAULT_JOB_TYPES,
  WISHLIST_PRIORITIES,
  COMPENSATION_PERIODS,
  MAX_FILE_SIZE_BYTES,
  ALLOWED_ATTACHMENT_EXTENSIONS,
  PDF_ONLY_EXTENSIONS,
  FILE_CATEGORIES,
  DEFAULT_SETTINGS,
  PAGE_SIZE_DEFAULT,
  CSRF_HEADER_NAME,
  CSRF_HEADER_VALUE,
};
