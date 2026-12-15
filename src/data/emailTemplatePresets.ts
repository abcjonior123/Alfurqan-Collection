export type EmailTemplateCategory =
  | 'Admissions & Onboarding'
  | 'Classes & Progress'
  | 'Billing & Receipts'
  | 'Announcements & Notices';

export type EmailTemplateId =
  | 'trial-welcome'
  | 'portal-credentials'
  | 'class-link-reminder'
  | 'fee-reminder'
  | 'payment-receipt'
  | 'progress-feedback'
  | 'makeup-reschedule'
  | 'certificate-award'
  | 'launch-announcement'
  | 'official-notice';

export interface EmailTemplatePreset {
  id: EmailTemplateId;
  name: string;
  category: EmailTemplateCategory;
  audience: string;
  headerBadge: string;
  arabicGreeting: string;
  defaultSubject: string;
  headline: string;
  subheadline: string;
  defaultCourseOrTopic: string;
  defaultScheduleOrDate: string;
  defaultAmountOrRef: string;
  defaultOpeningBody: string;
  defaultHighlightNote: string;
  defaultCtaLabel: string;
  defaultCtaPath: string;
  closingTeam: string;
}

export const ACADEMY_EMAIL_TEMPLATE_PRESETS: EmailTemplatePreset[] = [
  {
    id: 'trial-welcome',
    name: 'Free Trial Confirmation & Schedule',
    category: 'Admissions & Onboarding',
    audience: 'New Students & Parents',
    headerBadge: 'Admissions Office',
    arabicGreeting: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ',
    defaultSubject: 'Your 2 Free 1-on-1 Trial Classes Are Scheduled – Alfurqan Academy',
    headline: 'Your Free Trial Classes Are Confirmed',
    subheadline: 'Personalized 1-on-1 Online Quran, Tajweed, Hifz & Arabic Instruction',
    defaultCourseOrTopic: 'Noorani Qaida & Tajweed (1-on-1 Live)',
    defaultScheduleOrDate: 'Saturday at 5:00 PM (Your Local Time)',
    defaultAmountOrRef: 'TRIAL-CONFIRMED · Free (No Card Needed)',
    defaultOpeningBody:
      'JazakAllahu Khayran for choosing Alfurqan Academy. We are delighted to welcome you and your family. Your dedicated instructor has been assigned based on your preferred schedule, language, and learning goals.\n\nPlease join 5 minutes before the scheduled start time using the classroom button below so your teacher can complete a gentle baseline assessment and begin your interactive Digital Pen Tablet lesson.',
    defaultHighlightNote:
      'Before joining: ensure a quiet space, stable internet, and clear microphone audio. Parents are warmly welcome to sit beside young learners during the trial sessions.',
    defaultCtaLabel: 'Open Student Portal & Join Class',
    defaultCtaPath: '/portal',
    closingTeam: 'Alfurqan Academy Admissions Team',
  },
  {
    id: 'portal-credentials',
    name: 'Portal Welcome & Account Access',
    category: 'Admissions & Onboarding',
    audience: 'Students, Parents, Teachers & Staff',
    headerBadge: 'Portal Access',
    arabicGreeting: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    defaultSubject: 'Welcome to Alfurqan Workplace – Your Portal Access Details',
    headline: 'Welcome to Your Alfurqan Academy Portal',
    subheadline: 'Unified Live Classroom, Homework, Attendance & Fee Workspace',
    defaultCourseOrTopic: 'Student & Parent Learning Portal',
    defaultScheduleOrDate: 'Active Immediately',
    defaultAmountOrRef: 'Sign in with your registered email',
    defaultOpeningBody:
      'Assalamu Alaikum! Your official Alfurqan Academy portal account is now active. From your dashboard you can join 1-on-1 live classrooms, download homework & class PDF reports, track attendance, and manage monthly tuition securely.\n\nFor your privacy and security, please sign in directly using the button below and update your password inside your profile settings if desired.',
    defaultHighlightNote:
      'Never share your account password via unverified messages. If you ever need login assistance, message our coordinator directly on WhatsApp.',
    defaultCtaLabel: 'Sign In to Portal',
    defaultCtaPath: '/portal',
    closingTeam: 'Alfurqan Academy Support Desk',
  },
  {
    id: 'class-link-reminder',
    name: 'Live Classroom Link & Session Reminder',
    category: 'Classes & Progress',
    audience: 'Students & Parents',
    headerBadge: 'Live Class Reminder',
    arabicGreeting: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ',
    defaultSubject: 'Reminder: Upcoming Live 1-on-1 Quran Class – Alfurqan Academy',
    headline: 'Your Live Class Starts Soon',
    subheadline: 'Interactive 1-on-1 Classroom & Digital Whiteboard Session',
    defaultCourseOrTopic: 'Quran Recitation with Tajweed',
    defaultScheduleOrDate: 'Today · 6:00 PM (Local Time)',
    defaultAmountOrRef: 'Classroom Link Ready',
    defaultOpeningBody:
      'This is a gentle reminder for your upcoming live 1-on-1 session with your Alfurqan Academy instructor. Your virtual classroom and digital whiteboard are ready.\n\nPlease have your Mushaf, Qaida, or assigned revision lesson open before joining so you can make the most of every minute with your teacher.',
    defaultHighlightNote:
      'If you ever need to reschedule due to an unavoidable commitment, kindly notify your Coordinator at least 4 hours in advance.',
    defaultCtaLabel: 'Join Live Classroom',
    defaultCtaPath: '/portal',
    closingTeam: 'Alfurqan Academic Coordination Team',
  },
  {
    id: 'fee-reminder',
    name: 'Monthly Tuition Fee Reminder',
    category: 'Billing & Receipts',
    audience: 'Parents & Adult Students',
    headerBadge: 'Billing & Accounts',
    arabicGreeting: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ',
    defaultSubject: 'Friendly Tuition Fee Notice – Alfurqan Academy',
    headline: 'Monthly Tuition Fee Reminder',
    subheadline: 'Transparent Monthly Support for Uninterrupted 1-on-1 Learning',
    defaultCourseOrTopic: 'Monthly 1-on-1 Tuition Plan (4 Classes/Week)',
    defaultScheduleOrDate: 'Due Date: 5th of This Month',
    defaultAmountOrRef: '$50.00 USD',
    defaultOpeningBody:
      'We pray you and your family are in the best of health and Iman. This is a respectful reminder regarding the upcoming monthly tuition fee for continued 1-on-1 classes.\n\nYou can pay conveniently online via PayPal, Debit/Credit Card, or Apple Pay inside your Parent Portal, or reply to this email with your payment confirmation reference.',
    defaultHighlightNote:
      'Need a flexible due date or family sibling discount review? Simply reply to this email or message our Accounts & Coordinator team on WhatsApp.',
    defaultCtaLabel: 'View Invoice & Pay Online',
    defaultCtaPath: '/portal',
    closingTeam: 'Alfurqan Academy Accounts & Billing Office',
  },
  {
    id: 'payment-receipt',
    name: 'Payment Receipt & Thank You',
    category: 'Billing & Receipts',
    audience: 'Parents & Students',
    headerBadge: 'Payment Confirmed',
    arabicGreeting: 'جَزَاكُمُ اللَّهُ خَيْرًا',
    defaultSubject: 'Payment Receipt Confirmed – JazakAllahu Khayran | Alfurqan Academy',
    headline: 'Tuition Payment Received',
    subheadline: 'Official Payment Confirmation & Academy Receipt',
    defaultCourseOrTopic: 'Monthly Tuition Fee Settlement',
    defaultScheduleOrDate: 'Processed Today',
    defaultAmountOrRef: 'RECEIPT-VERIFIED · Paid in Full',
    defaultOpeningBody:
      'JazakAllahu Khayran for your timely tuition payment. We confirm that your payment has been received, verified, and recorded in your academy billing ledger.\n\nMay Allah accept your dedication to learning and teaching His Book and place abundant barakah in your family and sustenance.',
    defaultHighlightNote:
      'Your complete billing history and downloadable receipts remain available anytime in your Student & Parent Portal.',
    defaultCtaLabel: 'Open Billing History',
    defaultCtaPath: '/portal',
    closingTeam: 'Alfurqan Academy Finance Team',
  },
  {
    id: 'progress-feedback',
    name: 'Student Progress & Tajweed Report',
    category: 'Classes & Progress',
    audience: 'Parents & Students',
    headerBadge: 'Academic Progress',
    arabicGreeting: 'مَا شَاءَ اللَّهُ لَا قُوَّةَ إِلَّا بِاللَّهِ',
    defaultSubject: 'Monthly Student Progress & Tajweed Evaluation – Alfurqan Academy',
    headline: 'Student Progress & Evaluation Report',
    subheadline: 'Detailed Feedback on Recitation, Tajweed & Memorization',
    defaultCourseOrTopic: 'Tajweed, Makharij & Sabaq Progress',
    defaultScheduleOrDate: 'Current Assessment Period',
    defaultAmountOrRef: 'Attendance: Regular · Tajweed: Improving Steadily',
    defaultOpeningBody:
      'Alhamdulillah, we are pleased to share a structured progress update on recent 1-on-1 lessons. Consistent daily revision (10–15 minutes between classes) makes a remarkable difference in fluency, confidence, and retention.\n\nPlease review the highlights below and encourage regular revision at home before the next session.',
    defaultHighlightNote:
      'Recommended Home Practice: Listen to the lesson audio twice daily and revise the last 3 memorized/practiced lines aloud with clear makharij.',
    defaultCtaLabel: 'View Full Report in Portal',
    defaultCtaPath: '/portal',
    closingTeam: 'Alfurqan Faculty & Academic Supervision',
  },
  {
    id: 'makeup-reschedule',
    name: 'Make-Up / Rescheduled Class Notice',
    category: 'Classes & Progress',
    audience: 'Students, Parents & Teachers',
    headerBadge: 'Schedule Update',
    arabicGreeting: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ',
    defaultSubject: 'Make-Up Class Scheduled – Updated Time & Link | Alfurqan Academy',
    headline: 'Your Make-Up Class Has Been Scheduled',
    subheadline: 'Ensuring Zero Missed Lessons in Your Learning Journey',
    defaultCourseOrTopic: '1-on-1 Make-Up Session',
    defaultScheduleOrDate: 'Sunday at 4:30 PM (Your Local Time)',
    defaultAmountOrRef: 'Confirmed Make-Up Slot',
    defaultOpeningBody:
      'To ensure your learning remains completely uninterrupted, our Academic Coordinator has arranged a dedicated make-up session at the confirmed date and time below.\n\nPlease mark this slot in your calendar and use your portal classroom link to join directly.',
    defaultHighlightNote:
      'If this make-up time needs an adjustment, reply to this email or message your Coordinator on WhatsApp right away.',
    defaultCtaLabel: 'Check Updated Schedule',
    defaultCtaPath: '/portal',
    closingTeam: 'Alfurqan Scheduling & Coordination Desk',
  },
  {
    id: 'certificate-award',
    name: 'Completion Certificate Congratulations',
    category: 'Classes & Progress',
    audience: 'Graduating Students & Parents',
    headerBadge: 'Achievement Award',
    arabicGreeting: 'مُبَارَكٌ عَلَيْكُمْ — بَارَكَ اللَّهُ فِيكُمْ',
    defaultSubject: 'Mubarak! Official Completion Certificate Awarded – Alfurqan Academy',
    headline: 'Congratulations on Your Achievement',
    subheadline: 'Official Alfurqan Academy Completion Recognition',
    defaultCourseOrTopic: 'Quran & Tajweed Mastery Program',
    defaultScheduleOrDate: 'Awarded This Week',
    defaultAmountOrRef: 'Official Serial Verified',
    defaultOpeningBody:
      'Mubarak to the student and entire family! Through sincere effort, discipline, and consistent attendance, this milestone has been completed with distinction.\n\nYour official digital completion certificate is now available to view, print, and share directly from your Student & Parent Portal.',
    defaultHighlightNote:
      'We look forward to guiding the next stage of your Islamic & Quranic studies—from advanced Tajweed and Hifz to Spoken Arabic.',
    defaultCtaLabel: 'Download Certificate in Portal',
    defaultCtaPath: '/portal',
    closingTeam: 'Principal & Faculty · Alfurqan Academy',
  },
  {
    id: 'launch-announcement',
    name: 'Course / Learning App Launch Invite',
    category: 'Announcements & Notices',
    audience: 'Waitlist Subscribers & Students',
    headerBadge: 'New Launch',
    arabicGreeting: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    defaultSubject: 'Now Live: New Course & Interactive Learning App – Alfurqan Academy',
    headline: 'It Is Now Live — Start Learning Today',
    subheadline: 'Interactive Arabic & Recorded Self-Paced Modules Open for Enrollment',
    defaultCourseOrTopic: 'Alfurqan Interactive Learning App & Recorded Library',
    defaultScheduleOrDate: 'Open Now · Immediate Access',
    defaultAmountOrRef: 'Waitlist Priority Access',
    defaultOpeningBody:
      'JazakAllahu Khayran for joining our launch notification list! We are excited to announce that our newly prepared learning module is now officially live and ready for you.\n\nExplore structured lessons, clear audio pronunciation guides, and step-by-step practice exercises at your own pace from any phone, tablet, or computer.',
    defaultHighlightNote:
      'Have questions or want to pair this self-paced track with a live 1-on-1 teacher? Book a free trial anytime.',
    defaultCtaLabel: 'Explore Learning App',
    defaultCtaPath: '/learning-app',
    closingTeam: 'Alfurqan Academy Curriculum Team',
  },
  {
    id: 'official-notice',
    name: 'General Official Academy Notice',
    category: 'Announcements & Notices',
    audience: 'All Recipients (Students, Parents & Staff)',
    headerBadge: 'Official Notice',
    arabicGreeting: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ',
    defaultSubject: 'Important Announcement from Alfurqan Academy Administration',
    headline: 'Official Academy Announcement',
    subheadline: 'Important Update for Our Global Alfurqan Community',
    defaultCourseOrTopic: 'Academy Administration Update',
    defaultScheduleOrDate: 'Effective Immediately',
    defaultAmountOrRef: 'Administration Circular',
    defaultOpeningBody:
      'We pray this message reaches you and your loved ones in complete peace, health, and blessings.\n\nPlease take a moment to review the important announcement and details shared below from the Alfurqan Academy Administration.',
    defaultHighlightNote:
      'For any clarification regarding class timings, portals, or schedules, please reply directly to this email or contact our Coordinator on WhatsApp.',
    defaultCtaLabel: 'Visit Alfurqan Academy',
    defaultCtaPath: '/',
    closingTeam: 'Alfurqan Academy Administration',
  },
];
