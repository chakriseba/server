import { prisma } from '../lib/prisma';

export type EmailTemplateKey =
  | 'otp_verify'
  | 'otp_login'
  | 'otp_reset'
  | 'job_match_alert'
  | 'subscriber_job_alert'
  | 'application_payment_receipt'
  | 'application_cancelled_refund'
  | 'admit_card_published'
  | 'application_status_slip'
  | 'test_job_alert'
  | 'bulk_notification';

export type EmailTemplateCategory = 'auth' | 'alerts' | 'applications' | 'system';

export interface EmailTemplatePlaceholder {
  token: string;
  label: string;
  sample: string;
}

export interface EmailTemplateDefinition {
  key: EmailTemplateKey;
  name: string;
  description: string;
  category: EmailTemplateCategory;
  subject: string;
  html: string;
  enabled: boolean;
  placeholders: EmailTemplatePlaceholder[];
}

export interface EmailTemplateOverride {
  subject?: string;
  html?: string;
  enabled?: boolean;
  updatedAt?: string;
}

export interface EmailTemplateRecord extends EmailTemplateDefinition {
  isCustomized: boolean;
  defaultSubject: string;
  defaultHtml: string;
  updatedAt?: string;
}

export interface RenderEmailTemplateResult {
  subject: string;
  html: string;
  enabled: boolean;
}

export type EmailTemplateVars = Record<string, string | number | boolean | null | undefined>;

const CACHE_TTL_MS = 10_000;
const TRUSTED_HTML_KEYS = new Set([
  'extraHtml',
  'detailsHtml',
  'actionButtonHtml',
  'positionsHtml',
  'refundHtml',
  'rollHtml',
]);

let cachedOverrides: Record<string, EmailTemplateOverride> | null = null;
let cacheExpiresAt = 0;

export function invalidateEmailTemplatesCache(): void {
  cachedOverrides = null;
  cacheExpiresAt = 0;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeSubject(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function wrapLayout(subtitle: string, bodyHtml: string, accent = '#065f46'): string {
  return [
    '<div style="font-family: \'Segoe UI\', \'Noto Sans Bengali\', Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; background: #ffffff;">',
    `  <div style="background: ${accent}; color: #ffffff; padding: 20px 24px;">`,
    '    <h2 style="margin: 0; font-size: 18px; font-weight: 700;">{{siteName}}</h2>',
    `    <p style="margin: 4px 0 0; font-size: 12px; opacity: 0.92;">${subtitle}</p>`,
    '  </div>',
    '  <div style="padding: 24px; color: #1e293b; font-size: 14px; line-height: 1.7;">',
    bodyHtml,
    '    <p style="margin: 22px 0 0; padding-top: 14px; border-top: 1px solid #f1f5f9; color: #64748b; font-size: 12px;">ধন্যবাদান্তে,<br/><strong>{{siteName}} টিম</strong></p>',
    '  </div>',
    '</div>',
  ].join('\n');
}

export const DEFAULT_EMAIL_TEMPLATES: EmailTemplateDefinition[] = [
  {
    key: 'otp_verify',
    name: 'ইমেইল ভেরিফিকেশন ওটিপি',
    description: 'নতুন অ্যাকাউন্ট তৈরি বা ইমেইল যাচাইকরণের সময় পাঠানো ৬-সংখ্যার ওটিপি ইমেইল।',
    category: 'auth',
    subject: '{{siteName}} — ইমেইল ভেরিফিকেশন ওটিপি',
    html: wrapLayout(
      'ইমেইল যাচাইকরণ কোড (OTP)',
      [
        '    <p style="margin-top: 0;">আপনার অ্যাকাউন্ট সুরক্ষিত রাখতে নিচের ৬-সংখ্যার যাচাইকরণ কোডটি ব্যবহার করুন:</p>',
        '    <div style="margin: 18px 0; text-align: center;">',
        '      <span style="display: inline-block; font-size: 30px; font-weight: 700; letter-spacing: 6px; color: #059669; background: #ecfdf5; border: 1px solid #a7f3d0; padding: 12px 24px; border-radius: 10px; font-family: monospace;">{{otp}}</span>',
        '    </div>',
        '    <p style="font-size: 13px; color: #475569;">এই কোডটি আগামী <strong>{{expiryMinutes}} মিনিট</strong> কার্যকর থাকবে। নিরাপত্তার স্বার্থে কোডটি কারো সাথে শেয়ার করবেন না।</p>',
        '    <p style="font-size: 12px; color: #94a3b8; margin-bottom: 0;">ইমেইল: {{email}}</p>',
      ].join('\n'),
      '#059669',
    ),
    enabled: true,
    placeholders: [
      { token: '{{otp}}', label: 'ওটিপি কোড', sample: '482913' },
      { token: '{{email}}', label: 'প্রাপকের ইমেইল', sample: 'candidate@example.com' },
      { token: '{{siteName}}', label: 'সাইটের নাম', sample: 'চাকরি সেবা' },
      { token: '{{expiryMinutes}}', label: 'মেয়াদ (মিনিট)', sample: '১০' },
    ],
  },
  {
    key: 'otp_login',
    name: 'লগইন ভেরিফিকেশন ওটিপি',
    description: 'এককালীন লগইন ওটিপি কোড দিয়ে ড্যাশবোর্ডে প্রবেশের ইমেইল।',
    category: 'auth',
    subject: '{{siteName}} — লগইন ভেরিফিকেশন ওটিপি',
    html: wrapLayout(
      'নিরাপদ লগইন কোড (OTP)',
      [
        '    <p style="margin-top: 0;">আপনার ড্যাশবোর্ডে প্রবেশের জন্য নিচের এককালীন লগইন কোডটি ব্যবহার করুন:</p>',
        '    <div style="margin: 18px 0; text-align: center;">',
        '      <span style="display: inline-block; font-size: 30px; font-weight: 700; letter-spacing: 6px; color: #0284c7; background: #f0f9ff; border: 1px solid #bae6fd; padding: 12px 24px; border-radius: 10px; font-family: monospace;">{{otp}}</span>',
        '    </div>',
        '    <p style="font-size: 13px; color: #475569;">এই কোডটি আগামী <strong>{{expiryMinutes}} মিনিট</strong> কার্যকর থাকবে। আপনি লগইনের অনুরোধ না করে থাকলে এই ইমেইলটি উপেক্ষা করুন।</p>',
        '    <p style="font-size: 12px; color: #94a3b8; margin-bottom: 0;">ইমেইল: {{email}}</p>',
      ].join('\n'),
      '#0284c7',
    ),
    enabled: true,
    placeholders: [
      { token: '{{otp}}', label: 'ওটিপি কোড', sample: '739104' },
      { token: '{{email}}', label: 'প্রাপকের ইমেইল', sample: 'candidate@example.com' },
      { token: '{{siteName}}', label: 'সাইটের নাম', sample: 'চাকরি সেবা' },
      { token: '{{expiryMinutes}}', label: 'মেয়াদ (মিনিট)', sample: '১০' },
    ],
  },
  {
    key: 'otp_reset',
    name: 'পাসওয়ার্ড রিসেট ওটিপি',
    description: 'পাসওয়ার্ড ভুলে গেলে রিসেট করার জন্য পাঠানো যাচাইকরণ ওটিপি ইমেইল।',
    category: 'auth',
    subject: '{{siteName}} — পাসওয়ার্ড রিসেট ওটিপি',
    html: wrapLayout(
      'পাসওয়ার্ড রিসেট অনুরোধ',
      [
        '    <p style="margin-top: 0;">আপনার অ্যাকাউন্টের পাসওয়ার্ড রিসেট করার জন্য নিচের ৬-সংখ্যার ওটিপি কোডটি ব্যবহার করুন:</p>',
        '    <div style="margin: 18px 0; text-align: center;">',
        '      <span style="display: inline-block; font-size: 30px; font-weight: 700; letter-spacing: 6px; color: #b45309; background: #fffbeb; border: 1px solid #fde68a; padding: 12px 24px; border-radius: 10px; font-family: monospace;">{{otp}}</span>',
        '    </div>',
        '    <p style="font-size: 13px; color: #475569;">এই কোডটি আগামী <strong>{{expiryMinutes}} মিনিট</strong> কার্যকর থাকবে। আপনি এই অনুরোধ না করে থাকলে আপনার অ্যাকাউন্ট নিরাপদ আছে—কোডটি কারো সাথে শেয়ার করবেন না।</p>',
        '    <p style="font-size: 12px; color: #94a3b8; margin-bottom: 0;">ইমেইল: {{email}}</p>',
      ].join('\n'),
      '#b45309',
    ),
    enabled: true,
    placeholders: [
      { token: '{{otp}}', label: 'ওটিপি কোড', sample: '516283' },
      { token: '{{email}}', label: 'প্রাপকের ইমেইল', sample: 'candidate@example.com' },
      { token: '{{siteName}}', label: 'সাইটের নাম', sample: 'চাকরি সেবা' },
      { token: '{{expiryMinutes}}', label: 'মেয়াদ (মিনিট)', sample: '১০' },
    ],
  },
  {
    key: 'job_match_alert',
    name: 'যোগ্যতাভিত্তিক নতুন জব অ্যালার্ট',
    description: 'নতুন সার্কুলার প্রকাশিত হলে যোগ্য নিবন্ধিত প্রার্থীদের পাঠানো অ্যালার্ট ইমেইল।',
    category: 'alerts',
    subject: 'নতুন নিয়োগ বিজ্ঞপ্তি: {{organization}} — {{jobTitle}}',
    html: wrapLayout(
      'যোগ্যতাভিত্তিক জব অ্যালার্ট',
      [
        '    <p style="margin-top: 0;">প্রিয় <strong>{{name}}</strong>,</p>',
        '    <p>আপনার শিক্ষাগত যোগ্যতা, বয়স ও জেলা অনুযায়ী <strong>{{organization}}</strong>-এর নতুন নিয়োগ বিজ্ঞপ্তি প্রকাশিত হয়েছে:</p>',
        '    <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; padding: 14px 16px; margin: 16px 0;">',
        '      <div style="font-size: 15px; font-weight: 700; color: #065f46;">{{jobTitle}}</div>',
        '      <div style="font-size: 13px; color: #334155; margin-top: 4px;">প্রতিষ্ঠান: {{organization}}</div>',
        '      {{extraHtml}}',
        '    </div>',
        '    <p style="margin: 18px 0 0;"><a href="{{jobUrl}}" style="display: inline-block; padding: 10px 20px; background: #047857; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600;">বিস্তারিত দেখুন ও আবেদন করুন</a></p>',
      ].join('\n'),
      '#065f46',
    ),
    enabled: true,
    placeholders: [
      { token: '{{name}}', label: 'প্রার্থীর নাম', sample: 'তানভীর আহমেদ' },
      { token: '{{organization}}', label: 'প্রতিষ্ঠানের নাম', sample: 'বাংলাদেশ ব্যাংক' },
      { token: '{{jobTitle}}', label: 'সার্কুলারের শিরোনাম', sample: 'সহকারী পরিচালক (জেনারেল) নিয়োগ ২০২৬' },
      { token: '{{eligiblePositions}}', label: 'যোগ্য পদসমূহ', sample: 'সহকারী পরিচালক, অফিসার' },
      { token: '{{jobUrl}}', label: 'সার্কুলার লিংক', sample: 'https://job-portal.moshiur.pro/jobs' },
      { token: '{{siteName}}', label: 'সাইটের নাম', sample: 'চাকরি সেবা' },
      { token: '{{extraHtml}}', label: 'অতিরিক্ত তথ্য (HTML)', sample: '<div style="font-size: 13px; color: #047857; margin-top: 6px;">যোগ্য পদসমূহ: <strong>সহকারী পরিচালক, অফিসার</strong></div>' },
    ],
  },
  {
    key: 'subscriber_job_alert',
    name: 'সাবস্ক্রাইবার জব অ্যালার্ট',
    description: 'ইমেইল জব অ্যালার্ট সাবস্ক্রাইবারদের কাছে নতুন সার্কুলার প্রকাশের বার্তা।',
    category: 'alerts',
    subject: 'জব অ্যালার্ট: {{organization}} — {{jobTitle}}',
    html: wrapLayout(
      'নতুন নিয়োগ বিজ্ঞপ্তি অ্যালার্ট',
      [
        '    <p style="margin-top: 0;"><strong>{{organization}}</strong>-এর নতুন নিয়োগ বিজ্ঞপ্তি প্রকাশিত হয়েছে:</p>',
        '    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 16px; margin: 16px 0;">',
        '      <div style="font-size: 15px; font-weight: 700; color: #0f172a;">{{jobTitle}}</div>',
        '      <div style="font-size: 13px; color: #475569; margin-top: 4px;">প্রতিষ্ঠান: {{organization}}</div>',
        '    </div>',
        '    <p style="margin: 18px 0 0;"><a href="{{jobUrl}}" style="display: inline-block; padding: 10px 20px; background: #047857; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600;">বিস্তারিত দেখুন ও আবেদন করুন</a></p>',
      ].join('\n'),
      '#0f766e',
    ),
    enabled: true,
    placeholders: [
      { token: '{{organization}}', label: 'প্রতিষ্ঠানের নাম', sample: 'বাংলাদেশ রেলওয়ে' },
      { token: '{{jobTitle}}', label: 'সার্কুলারের শিরোনাম', sample: 'সহকারী স্টেশন মাস্টার নিয়োগ বিজ্ঞপ্তি ২০২৬' },
      { token: '{{jobUrl}}', label: 'সার্কুলার লিংক', sample: 'https://job-portal.moshiur.pro/jobs' },
      { token: '{{siteName}}', label: 'সাইটের নাম', sample: 'চাকরি সেবা' },
    ],
  },
  {
    key: 'application_payment_receipt',
    name: 'আবেদন ও পেমেন্ট রসিদ',
    description: 'প্রার্থী আবেদন জমা দেওয়ার পর পাঠানো কনফার্মেশন ও পেমেন্ট রসিদ ইমেইল।',
    category: 'applications',
    subject: 'আবেদন ও পেমেন্ট রসিদ — {{organization}} ({{trackingNumber}})',
    html: wrapLayout(
      'আবেদন গ্রহণ ও পেমেন্ট রসিদ',
      [
        '    <p style="margin-top: 0;">প্রিয় <strong>{{name}}</strong>,</p>',
        '    <p><strong>{{organization}}</strong>-এর <strong>{{jobTitle}}</strong> পদে আপনার আবেদন সফলভাবে গৃহীত হয়েছে।</p>',
        '    <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 13px;">',
        '      <tr><td style="padding: 9px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: 600;">ট্র্যাকিং নম্বর</td><td style="padding: 9px 12px; border: 1px solid #e2e8f0; font-family: monospace; font-weight: 700;">{{trackingNumber}}</td></tr>',
        '      <tr><td style="padding: 9px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: 600;">প্রতিষ্ঠান</td><td style="padding: 9px 12px; border: 1px solid #e2e8f0;">{{organization}}</td></tr>',
        '      <tr><td style="padding: 9px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: 600;">পদের নাম</td><td style="padding: 9px 12px; border: 1px solid #e2e8f0;">{{jobTitle}}</td></tr>',
        '      <tr><td style="padding: 9px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: 600;">মোট পরিশোধিত</td><td style="padding: 9px 12px; border: 1px solid #e2e8f0; font-weight: 700; color: #047857;">৳{{totalAmount}}</td></tr>',
        '    </table>',
        '    <p style="margin: 18px 0 0;"><a href="{{dashboardUrl}}" style="display: inline-block; padding: 10px 20px; background: #047857; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600;">ড্যাশবোর্ডে আবেদন দেখুন</a></p>',
      ].join('\n'),
      '#065f46',
    ),
    enabled: true,
    placeholders: [
      { token: '{{name}}', label: 'প্রার্থীর নাম', sample: 'নুসরাত জাহান' },
      { token: '{{organization}}', label: 'প্রতিষ্ঠানের নাম', sample: 'প্রাথমিক শিক্ষা অধিদপ্তর' },
      { token: '{{jobTitle}}', label: 'পদের নাম', sample: 'সহকারী শিক্ষক' },
      { token: '{{trackingNumber}}', label: 'ট্র্যাকিং নম্বর', sample: 'CS-2026-8841' },
      { token: '{{totalAmount}}', label: 'মোট পরিশোধিত ফি', sample: '320' },
      { token: '{{dashboardUrl}}', label: 'ড্যাশবোর্ড লিংক', sample: 'https://job-portal.moshiur.pro/dashboard/applications' },
      { token: '{{siteName}}', label: 'সাইটের নাম', sample: 'চাকরি সেবা' },
    ],
  },
  {
    key: 'application_cancelled_refund',
    name: 'আবেদন বাতিল ও রিফান্ড রসিদ',
    description: 'অ্যাডমিন আবেদন বাতিল (REJECTED) করলে এবং ওয়ালেটে রিফান্ড হলে পাঠানো ইমেইল।',
    category: 'applications',
    subject: 'আবেদন বাতিল ও রিফান্ড রসিদ ({{trackingNumber}})',
    html: wrapLayout(
      'আবেদন বাতিল ও রিফান্ড আপডেট',
      [
        '    <p style="margin-top: 0;">প্রিয় <strong>{{name}}</strong>,</p>',
        '    <p>আপনার আবেদন (ট্র্যাকিং নম্বর: <strong>{{trackingNumber}}</strong>) বাতিল করা হয়েছে।</p>',
        '    {{extraHtml}}',
        '    <p style="margin: 18px 0 0;"><a href="{{dashboardUrl}}" style="display: inline-block; padding: 10px 20px; background: #334155; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600;">ড্যাশবোর্ডে বিস্তারিত দেখুন</a></p>',
      ].join('\n'),
      '#b91c1c',
    ),
    enabled: true,
    placeholders: [
      { token: '{{name}}', label: 'প্রার্থীর নাম', sample: 'রাকিব হাসান' },
      { token: '{{trackingNumber}}', label: 'ট্র্যাকিং নম্বর', sample: 'CS-2026-5520' },
      { token: '{{refundAmount}}', label: 'রিফান্ড পরিমাণ', sample: '250' },
      { token: '{{refundNote}}', label: 'বাতিল বা রিফান্ড নোট', sample: 'পরিশোধিত ৳250 আপনার ওয়ালেটে ফেরত দেওয়া হয়েছে।' },
      { token: '{{dashboardUrl}}', label: 'ড্যাশবোর্ড লিংক', sample: 'https://job-portal.moshiur.pro/dashboard/applications' },
      { token: '{{siteName}}', label: 'সাইটের নাম', sample: 'চাকরি সেবা' },
      { token: '{{extraHtml}}', label: 'রিফান্ড বিবরণ (HTML)', sample: '<div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 12px 14px; color: #991b1b; font-size: 13px;">পরিশোধিত <strong>৳250</strong> আপনার ওয়ালেটে ফেরত দেওয়া হয়েছে।</div>' },
    ],
  },
  {
    key: 'admit_card_published',
    name: 'প্রবেশপত্র (Admit Card) প্রকাশিত',
    description: 'প্রার্থীর আবেদনে প্রবেশপত্র যুক্ত বা আপলোড হলে পাঠানো নোটিফিকেশন ইমেইল।',
    category: 'applications',
    subject: 'প্রবেশপত্র (Admit Card) প্রকাশিত — {{organization}} ({{trackingNumber}})',
    html: wrapLayout(
      'প্রবেশপত্র প্রকাশের বিজ্ঞপ্তি',
      [
        '    <p style="margin-top: 0;">প্রিয় <strong>{{name}}</strong>,</p>',
        '    <p><strong>{{organization}}</strong>-এর <strong>{{jobTitle}}</strong> পদের প্রবেশপত্র (Admit Card) আপনার ড্যাশবোর্ডে যুক্ত করা হয়েছে।</p>',
        '    <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 10px; padding: 14px 16px; margin: 16px 0; font-size: 13px;">',
        '      <div>ট্র্যাকিং নং: <strong>{{trackingNumber}}</strong></div>',
        '      {{extraHtml}}',
        '    </div>',
        '    <p style="margin: 18px 0 0;"><a href="{{dashboardUrl}}" style="display: inline-block; padding: 10px 20px; background: #1d4ed8; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600;">ড্যাশবোর্ড থেকে প্রবেশপত্র ডাউনলোড করুন</a></p>',
      ].join('\n'),
      '#1d4ed8',
    ),
    enabled: true,
    placeholders: [
      { token: '{{name}}', label: 'প্রার্থীর নাম', sample: 'সাদিয়া ইসলাম' },
      { token: '{{organization}}', label: 'প্রতিষ্ঠানের নাম', sample: 'বাংলাদেশ সরকারি কর্ম কমিশন' },
      { token: '{{jobTitle}}', label: 'পদের নাম', sample: 'সহকারী প্রোগ্রামার' },
      { token: '{{trackingNumber}}', label: 'ট্র্যাকিং নম্বর', sample: 'CS-2026-9912' },
      { token: '{{rollNumber}}', label: 'রোল নম্বর', sample: '450129' },
      { token: '{{dashboardUrl}}', label: 'ড্যাশবোর্ড লিংক', sample: 'https://job-portal.moshiur.pro/dashboard/applications' },
      { token: '{{siteName}}', label: 'সাইটের নাম', sample: 'চাকরি সেবা' },
      { token: '{{extraHtml}}', label: 'রোল নং (HTML)', sample: '<div style="margin-top: 4px;">রোল নং: <strong>450129</strong></div>' },
    ],
  },
  {
    key: 'application_status_slip',
    name: 'আবেদনের স্ট্যাটাস ও অফিশিয়াল স্লিপ',
    description: 'অ্যাডমিন প্যানেল থেকে আবেদনের আপডেট, ইউজার আইডি, পাসওয়ার্ড ও স্লিপ লিংক পাঠানোর ইমেইল।',
    category: 'applications',
    subject: '{{siteName}} — "{{jobTitle}}" আবেদনের আপডেট ও রসিদ ({{appId}})',
    html: wrapLayout(
      'আবেদন আপডেট ও পেমেন্ট রসিদ — CS-{{appId}}',
      [
        '    <p style="margin-top: 0;">আসসালামু আলাইকুম <strong>{{name}}</strong>,</p>',
        '    <p>আপনার <strong>{{jobTitle}}</strong>{{extraOrg}} আবেদনের সর্বশেষ তথ্য নিচে দেওয়া হলো:</p>',
        '    <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 13px;">',
        '      <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: 600;">আবেদন/রসিদ নং</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0; font-family: monospace;">CS-{{appId}}</td></tr>',
        '      <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: 600;">বর্তমান অবস্থা</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0; font-weight: 600;">{{statusLabel}}</td></tr>',
        '      <tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: 600;">মোট ফি ও মাধ্যম</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0;">৳{{totalAmount}} ({{paymentMethod}}{{trxSuffix}})</td></tr>',
        '      {{extraHtml}}',
        '    </table>',
        '    {{actionButtonHtml}}',
      ].join('\n'),
      '#065f46',
    ),
    enabled: true,
    placeholders: [
      { token: '{{name}}', label: 'প্রার্থীর নাম', sample: 'মেহেদী হাসান' },
      { token: '{{jobTitle}}', label: 'পদের বা সার্কুলারের নাম', sample: 'উপ-সহকারী প্রকৌশলী' },
      { token: '{{organization}}', label: 'প্রতিষ্ঠানের নাম', sample: 'এলজিইডি' },
      { token: '{{extraOrg}}', label: 'প্রতিষ্ঠান (বন্ধনীসহ)', sample: ' (এলজিইডি)' },
      { token: '{{appId}}', label: 'আবেদন আইডি', sample: 'APP-7841' },
      { token: '{{statusLabel}}', label: 'বর্তমান অবস্থা', sample: 'আবেদন সম্পন্ন ও ডেলিভার্ড' },
      { token: '{{totalAmount}}', label: 'মোট পরিশোধিত ফি', sample: '420' },
      { token: '{{paymentMethod}}', label: 'পেমেন্ট মাধ্যম', sample: 'bKash' },
      { token: '{{trxId}}', label: 'ট্রানজেকশন আইডি', sample: 'BKA9X72KL1' },
      { token: '{{trxSuffix}}', label: 'TrxID অংশ', sample: ', TrxID: BKA9X72KL1' },
      { token: '{{trackingId}}', label: 'ইউজার/ট্র্যাকিং আইডি', sample: 'USER849201' },
      { token: '{{password}}', label: 'পাসওয়ার্ড/পিন', sample: 'PASS4821' },
      { token: '{{slipUrl}}', label: 'অফিশিয়াল স্লিপ লিংক', sample: 'https://job-portal.moshiur.pro/dashboard/applications' },
      { token: '{{siteName}}', label: 'সাইটের নাম', sample: 'চাকরি সেবা' },
      { token: '{{extraHtml}}', label: 'আইডি ও পাসওয়ার্ড রো (HTML)', sample: '<tr><td style="padding: 8px 12px; border: 1px solid #e2e8f0; background: #f8fafc; font-weight: 600;">ইউজার/ট্র্যাকিং আইডি</td><td style="padding: 8px 12px; border: 1px solid #e2e8f0; font-family: monospace;">USER849201</td></tr>' },
      { token: '{{actionButtonHtml}}', label: 'স্লিপ ডাউনলোড বাটন (HTML)', sample: '<p><a href="https://job-portal.moshiur.pro/dashboard/applications" style="display: inline-block; padding: 10px 18px; background: #047857; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600;">অফিশিয়াল স্লিপ ডাউনলোড করুন</a></p>' },
    ],
  },
  {
    key: 'test_job_alert',
    name: 'টেস্ট জব অ্যালার্ট ইমেইল',
    description: 'প্রার্থী ড্যাশবোর্ড থেকে জব অ্যালার্ট টেস্ট করার সময় পাঠানো যাচাইকরণ ইমেইল।',
    category: 'alerts',
    subject: 'টেস্ট জব অ্যালার্ট — {{siteName}}',
    html: wrapLayout(
      'জব অ্যালার্ট সিস্টেম পরীক্ষা',
      [
        '    <p style="margin-top: 0;">প্রিয় <strong>{{name}}</strong>,</p>',
        '    <p>আপনার <strong>{{siteName}}</strong> ইমেইল জব অ্যালার্ট সিস্টেম সঠিকভাবে সক্রিয় রয়েছে।</p>',
        '    <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; padding: 14px 16px; margin: 16px 0; color: #166534; font-size: 13px;">',
        '      আপনার শিক্ষাগত যোগ্যতা ও পছন্দের জেলা অনুযায়ী নতুন সার্কুলার প্রকাশিত হলে এই ইমেইলে তাৎক্ষণিক অ্যালার্ট পাবেন।',
        '    </div>',
        '    <p style="margin: 18px 0 0;"><a href="{{dashboardUrl}}" style="display: inline-block; padding: 10px 20px; background: #047857; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600;">অ্যালার্ট সেটিংস পরিচালনা করুন</a></p>',
      ].join('\n'),
      '#059669',
    ),
    enabled: true,
    placeholders: [
      { token: '{{name}}', label: 'প্রার্থীর নাম', sample: 'ফারহানা আক্তার' },
      { token: '{{siteName}}', label: 'সাইটের নাম', sample: 'চাকরি সেবা' },
      { token: '{{dashboardUrl}}', label: 'অ্যালার্ট ড্যাশবোর্ড লিংক', sample: 'https://job-portal.moshiur.pro/dashboard/alerts' },
    ],
  },
  {
    key: 'bulk_notification',
    name: 'সাধারণ / বাল্ক নোটিফিকেশন ও ওয়ালেট আপডেট',
    description: 'ওয়ালেট রিচার্জ অনুমোদন/বাতিল এবং অ্যাডমিন বাল্ক ইমেইল নোটিফিকেশনের টেমপ্লেট।',
    category: 'system',
    subject: '{{title}} — {{siteName}}',
    html: wrapLayout(
      'গুরুত্বপূর্ণ নোটিফিকেশন',
      [
        '    <p style="margin-top: 0;">প্রিয় <strong>{{name}}</strong>,</p>',
        '    <h3 style="margin: 0 0 10px; font-size: 16px; color: #0f172a;">{{title}}</h3>',
        '    <p style="margin: 0 0 14px;">{{message}}</p>',
        '    {{extraHtml}}',
        '    {{actionButtonHtml}}',
      ].join('\n'),
      '#0f172a',
    ),
    enabled: true,
    placeholders: [
      { token: '{{name}}', label: 'প্রার্থীর নাম', sample: 'কামরুল ইসলাম' },
      { token: '{{title}}', label: 'নোটিফিকেশন শিরোনাম', sample: 'ওয়ালেট রিচার্জ অনুমোদিত' },
      { token: '{{message}}', label: 'বার্তার বিবরণ', sample: 'আপনার ৳500 (bKash) ওয়ালেট রিচার্জ অনুরোধ সফলভাবে অনুমোদিত হয়েছে।' },
      { token: '{{actionUrl}}', label: 'বাটন লিংক', sample: 'https://job-portal.moshiur.pro/dashboard/wallet' },
      { token: '{{actionLabel}}', label: 'বাটনের টেক্সট', sample: 'ওয়ালেট দেখুন' },
      { token: '{{siteName}}', label: 'সাইটের নাম', sample: 'চাকরি সেবা' },
      { token: '{{extraHtml}}', label: 'অতিরিক্ত বিবরণ (HTML)', sample: '<div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; font-size: 13px;">ট্রানজেকশন আইডি: <strong>TRX981234</strong><br/>বর্তমান ব্যালেন্স: <strong>৳1250</strong></div>' },
      { token: '{{actionButtonHtml}}', label: 'অ্যাকশন বাটন (HTML)', sample: '<p style="margin: 18px 0 0;"><a href="https://job-portal.moshiur.pro/dashboard/wallet" style="display: inline-block; padding: 10px 20px; background: #047857; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600;">ওয়ালেট দেখুন</a></p>' },
    ],
  },
];

const DEFAULT_TEMPLATE_MAP = new Map<EmailTemplateKey, EmailTemplateDefinition>(
  DEFAULT_EMAIL_TEMPLATES.map((t) => [t.key, t]),
);

export function isValidEmailTemplateKey(key: string): key is EmailTemplateKey {
  return DEFAULT_TEMPLATE_MAP.has(key as EmailTemplateKey);
}

export function getDefaultEmailTemplate(key: string): EmailTemplateDefinition | null {
  return DEFAULT_TEMPLATE_MAP.get(key as EmailTemplateKey) || null;
}

function interpolateTemplate(
  template: string,
  vars: EmailTemplateVars,
  escapeValues: boolean,
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, rawKey: string) => {
    if (!(rawKey in vars) || vars[rawKey] === undefined || vars[rawKey] === null) {
      return '';
    }
    const rawVal = String(vars[rawKey]);
    if (!escapeValues) return rawVal;
    if (TRUSTED_HTML_KEYS.has(rawKey)) return rawVal;
    return escapeHtml(rawVal);
  });
}

export function buildSampleVars(template: EmailTemplateDefinition): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const p of template.placeholders) {
    const cleanKey = p.token.replace(/^\{\{\s*/, '').replace(/\s*\}\}$/, '').trim();
    if (cleanKey) vars[cleanKey] = p.sample;
  }
  return vars;
}

export function renderRawTemplate(
  subjectTemplate: string,
  htmlTemplate: string,
  vars: EmailTemplateVars,
): { subject: string; html: string } {
  return {
    subject: sanitizeSubject(interpolateTemplate(subjectTemplate, vars, false)),
    html: interpolateTemplate(htmlTemplate, vars, true),
  };
}

async function readOverridesFromDb(): Promise<Record<string, EmailTemplateOverride>> {
  const now = Date.now();
  if (cachedOverrides && now < cacheExpiresAt) {
    return cachedOverrides;
  }

  try {
    const settings = await prisma.platformSettings.findUnique({
      where: { id: 'global' },
      select: { operational: true },
    });
    const operational =
      settings?.operational && typeof settings.operational === 'object'
        ? (settings.operational as Record<string, any>)
        : {};
    const saved =
      operational.emailTemplates && typeof operational.emailTemplates === 'object'
        ? (operational.emailTemplates as Record<string, EmailTemplateOverride>)
        : {};
    cachedOverrides = saved;
    cacheExpiresAt = now + CACHE_TTL_MS;
    return saved;
  } catch (err: any) {
    console.warn('[emailTemplates] Failed to read PlatformSettings overrides:', err?.message);
    return cachedOverrides || {};
  }
}

async function writeOverridesToDb(
  mutator: (current: Record<string, EmailTemplateOverride>) => Record<string, EmailTemplateOverride>,
): Promise<Record<string, EmailTemplateOverride>> {
  const existing = await prisma.platformSettings.findUnique({
    where: { id: 'global' },
    select: { operational: true },
  });
  const currentOp =
    existing?.operational && typeof existing.operational === 'object'
      ? (existing.operational as Record<string, any>)
      : {};
  const currentTemplates =
    currentOp.emailTemplates && typeof currentOp.emailTemplates === 'object'
      ? ({ ...(currentOp.emailTemplates as Record<string, EmailTemplateOverride>) })
      : {};

  const nextTemplates = mutator(currentTemplates);

  await prisma.platformSettings.upsert({
    where: { id: 'global' },
    update: {
      operational: {
        ...currentOp,
        emailTemplates: nextTemplates,
      } as any,
    },
    create: {
      id: 'global',
      operational: {
        emailTemplates: nextTemplates,
      } as any,
    },
  });

  invalidateEmailTemplatesCache();
  cachedOverrides = nextTemplates;
  cacheExpiresAt = Date.now() + CACHE_TTL_MS;
  return nextTemplates;
}

function mergeWithOverride(
  def: EmailTemplateDefinition,
  override?: EmailTemplateOverride,
): EmailTemplateRecord {
  const hasSubjectOverride = typeof override?.subject === 'string' && override.subject.trim().length > 0;
  const hasHtmlOverride = typeof override?.html === 'string' && override.html.trim().length > 0;
  const hasEnabledOverride = typeof override?.enabled === 'boolean';
  const subject = hasSubjectOverride ? override!.subject! : def.subject;
  const html = hasHtmlOverride ? override!.html! : def.html;
  const enabled = hasEnabledOverride ? override!.enabled! : def.enabled;
  const isCustomized = Boolean(hasSubjectOverride || hasHtmlOverride || hasEnabledOverride);

  return {
    ...def,
    subject,
    html,
    enabled,
    isCustomized,
    defaultSubject: def.subject,
    defaultHtml: def.html,
    updatedAt: override?.updatedAt,
  };
}

export async function getAllEmailTemplates(): Promise<EmailTemplateRecord[]> {
  const overrides = await readOverridesFromDb();
  return DEFAULT_EMAIL_TEMPLATES.map((def) => mergeWithOverride(def, overrides[def.key]));
}

export async function getEmailTemplateByKey(key: string): Promise<EmailTemplateRecord | null> {
  const def = getDefaultEmailTemplate(key);
  if (!def) return null;
  const overrides = await readOverridesFromDb();
  return mergeWithOverride(def, overrides[def.key]);
}

export async function saveEmailTemplate(
  key: string,
  patch: { subject?: string; html?: string; enabled?: boolean },
): Promise<EmailTemplateRecord> {
  const def = getDefaultEmailTemplate(key);
  if (!def) {
    throw new Error(`Invalid email template key: ${key}`);
  }

  const nowIso = new Date().toISOString();
  const nextOverrides = await writeOverridesToDb((current) => {
    const prev = current[def.key] || {};
    current[def.key] = {
      ...prev,
      ...(typeof patch.subject === 'string' ? { subject: sanitizeSubject(patch.subject) } : {}),
      ...(typeof patch.html === 'string' ? { html: patch.html } : {}),
      ...(typeof patch.enabled === 'boolean' ? { enabled: patch.enabled } : {}),
      updatedAt: nowIso,
    };
    return current;
  });

  return mergeWithOverride(def, nextOverrides[def.key]);
}

export async function saveEmailTemplates(
  input:
    | Array<{ key: string; subject?: string; html?: string; enabled?: boolean }>
    | Record<string, { subject?: string; html?: string; enabled?: boolean }>,
): Promise<EmailTemplateRecord[]> {
  const entries: Array<{ key: string; subject?: string; html?: string; enabled?: boolean }> =
    Array.isArray(input)
      ? input
      : Object.entries(input || {}).map(([key, val]) => ({ key, ...(val || {}) }));

  const nowIso = new Date().toISOString();
  const nextOverrides = await writeOverridesToDb((current) => {
    for (const item of entries) {
      if (!item?.key || !isValidEmailTemplateKey(item.key)) continue;
      const prev = current[item.key] || {};
      current[item.key] = {
        ...prev,
        ...(typeof item.subject === 'string' ? { subject: sanitizeSubject(item.subject) } : {}),
        ...(typeof item.html === 'string' ? { html: item.html } : {}),
        ...(typeof item.enabled === 'boolean' ? { enabled: item.enabled } : {}),
        updatedAt: nowIso,
      };
    }
    return current;
  });

  return DEFAULT_EMAIL_TEMPLATES.map((def) => mergeWithOverride(def, nextOverrides[def.key]));
}

export async function resetEmailTemplate(key: string): Promise<EmailTemplateRecord> {
  const def = getDefaultEmailTemplate(key);
  if (!def) {
    throw new Error(`Invalid email template key: ${key}`);
  }

  const nextOverrides = await writeOverridesToDb((current) => {
    delete current[def.key];
    return current;
  });

  return mergeWithOverride(def, nextOverrides[def.key]);
}

export async function renderEmailTemplate(
  key: EmailTemplateKey | string,
  vars: EmailTemplateVars = {},
  fallback?: { subject: string; html: string },
): Promise<RenderEmailTemplateResult | null> {
  const enrichedVars: EmailTemplateVars = {
    siteName: 'চাকরি সেবা',
    dashboardUrl: 'https://job-portal.moshiur.pro/dashboard',
    ...vars,
  };

  const def = getDefaultEmailTemplate(key);
  if (!def) {
    if (!fallback) return null;
    const rendered = renderRawTemplate(fallback.subject, fallback.html, enrichedVars);
    return { ...rendered, enabled: true };
  }

  let record: EmailTemplateRecord;
  try {
    const overrides = await readOverridesFromDb();
    record = mergeWithOverride(def, overrides[def.key]);
  } catch {
    record = mergeWithOverride(def, undefined);
  }

  if (!record.enabled) {
    return {
      subject: '',
      html: '',
      enabled: false,
    };
  }

  const subjectTpl = record.subject?.trim() ? record.subject : fallback?.subject || def.subject;
  const htmlTpl = record.html?.trim() ? record.html : fallback?.html || def.html;
  const rendered = renderRawTemplate(subjectTpl, htmlTpl, enrichedVars);

  return {
    subject: rendered.subject,
    html: rendered.html,
    enabled: true,
  };
}
