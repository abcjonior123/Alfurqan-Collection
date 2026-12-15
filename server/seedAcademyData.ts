import crypto from 'crypto';
import type {
  AcademyDatabase,
  AttendanceStatus,
  CertificateRecord,
  ClassSchedule,
  FeeLedgerStatus,
  FeeMonthRecord,
  FeeReminderRecord,
  FinanceTransaction,
  InvoiceRecord,
  LeadRecord,
  LessonLog,
  MakeUpClassRecord,
  ParentMessageRecord,
  PaymentRecord,
  PortalNotification,
  PortalUser,
  ProgressReportRecord,
  StudentLifecycleStatus,
  TeacherSalaryRecord,
  TuitionBillingStatus,
} from './store.ts';

function fastHashedCredential(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function isoDaysAgo(days: number, hour = 12): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(hour, 15, 0, 0);
  return d.toISOString();
}

function isoDateDaysOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function monthKeyOffset(monthsBack: number): string {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - monthsBack);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabelShort(monthKey: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!m) return monthKey;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1));
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

const COUNTRY_PROFILES = [
  { country: 'United States', timezone: 'America/New_York (EST UTC-05:00)', dial: '+1' },
  { country: 'United States', timezone: 'America/Chicago (CST UTC-06:00)', dial: '+1' },
  { country: 'United Kingdom', timezone: 'Europe/London (GMT/BST UTC+00:00)', dial: '+44' },
  { country: 'Canada', timezone: 'America/Toronto (EST UTC-05:00)', dial: '+1' },
  { country: 'Australia', timezone: 'Australia/Sydney (AEST UTC+10:00)', dial: '+61' },
  { country: 'United Arab Emirates', timezone: 'Asia/Dubai (GST UTC+04:00)', dial: '+971' },
  { country: 'Saudi Arabia', timezone: 'Asia/Riyadh (AST UTC+03:00)', dial: '+966' },
  { country: 'Germany', timezone: 'Europe/Berlin (CET UTC+01:00)', dial: '+49' },
  { country: 'Singapore', timezone: 'Asia/Singapore (SGT UTC+08:00)', dial: '+65' },
  { country: 'Malaysia', timezone: 'Asia/Kuala_Lumpur (MYT UTC+08:00)', dial: '+60' },
];

const COURSE_TITLES = [
  'Quran Reading with Tajweed (incl. Noorani Qaida)',
  'Quran Memorization (Hifz-ul-Quran)',
  'Understand Quran (Word-by-Word Tafsir)',
  'Islamic Studies for Kids & Youth',
  'Arabic Grammar (Nahw & Sarf)',
  'Spoken Arabic (Fusha & Daily Conversation)',
  'Short Course: Noorani Qaida Intensive',
  'Short Course: Salah, Duas & 40 Hadith',
];

const TUITION_PLAN_LABELS = [
  { label: 'Starter Plan · 2 Days/Week ($35)', usd: 35, days: ['Mon', 'Wed'] },
  { label: 'Standard Plan · 3 Days/Week ($45)', usd: 45, days: ['Mon', 'Wed', 'Fri'] },
  { label: 'Standard Plan · 3 Days/Week ($45)', usd: 45, days: ['Tue', 'Thu', 'Sat'] },
  { label: 'Accelerated Plan · 5 Days/Week ($70)', usd: 70, days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] },
  { label: 'Weekend Intensive · Sat & Sun ($38)', usd: 38, days: ['Sat', 'Sun'] },
];

const MALE_FIRST_NAMES = [
  'Abdullah', 'Zayn', 'Hamza', 'Ibrahim', 'Yusuf', 'Rayyan', 'Ayaan', 'Umar', 'Saad', 'Bilal',
  'Musa', 'Idris', 'Daniyal', 'Zaid', 'Sulaiman', 'Isa', 'Kareem', 'Taha', 'Salman', 'Haroon',
  'Imran', 'Ammar', 'Huzaifa', 'Talha', 'Yahya',
];

const FEMALE_FIRST_NAMES = [
  'Maryam', 'Aisha', 'Hafsa', 'Zainab', 'Fatima', 'Khadija', 'Sumayya', 'Amina', 'Safiya', 'Hana',
  'Inaya', 'Noor', 'Ruqayyah', 'Sana', 'Alina', 'Layla', 'Sara', 'Zahra', 'Asma', 'Rania',
  'Yasmin', 'Juwayriya', 'Mahnoor', 'Eman', 'Dua',
];

const FAMILY_LAST_NAMES = [
  'Al-Mansoor', 'Siddiqui', 'Qureshi', 'Khan', 'Ahmed', 'Rahman', 'Farooq', 'Ansari', 'Malik', 'Hashmi',
  'Chaudhry', 'Al-Harbi', 'Al-Qahtani', 'Patel', 'Mirza', 'Javed', 'Sheikh', 'Abbasi', 'Raza', 'Usmani',
  'Dar', 'Hussain', 'Butt', 'Baig', 'Bukhari', 'Zafar', 'Naqvi', 'Tariq', 'Iqbal', 'Nadeem',
  'Mehmood', 'Saeed', 'Khatri', 'Ghafoor', 'Latif',
];

const TEACHER_PROFILES = [
  { name: 'Qari Muhammad Usman', gender: 'male', spec: 'Tajweed, Noorani Qaida & Hifz Master', rate: 325 },
  { name: 'Ustadha Ayesha Siddiqa', gender: 'female', spec: 'Female & Kids Tajweed + Noorani Qaida', rate: 300 },
  { name: 'Qari Hafiz Bilal Ahmad', gender: 'male', spec: 'Hifz-ul-Quran & Maqamat Recitation', rate: 325 },
  { name: 'Ustadha Fatima Al-Zahra', gender: 'female', spec: 'Spoken Arabic & Female Quran Reading', rate: 300 },
  { name: 'Ustadh Ibrahim Khalil', gender: 'male', spec: 'Arabic Grammar (Nahw & Sarf) & Tafsir', rate: 350 },
  { name: 'Ustadha Maryam Jameela', gender: 'female', spec: 'Noorani Qaida & Kids Islamic Studies', rate: 275 },
  { name: 'Qari Hamza Al-Qari', gender: 'male', spec: 'Quran Reading with Tajweed & Revision', rate: 275 },
  { name: 'Ustadha Khadija Noor', gender: 'female', spec: 'Hifz for Sisters & Tajweed Rules', rate: 325 },
  { name: 'Ustadh Omar Farooq', gender: 'male', spec: 'Understand Quran & Islamic Jurisprudence', rate: 300 },
  { name: 'Ustadha Hafsa Tariq', gender: 'female', spec: 'Young Learners Quran & Daily Duas', rate: 250 },
  { name: 'Qari Yusuf Al-Misri', gender: 'male', spec: 'Fusha Spoken Arabic & Tajweed Ijazah', rate: 350 },
  { name: 'Ustadha Zainab Qureshi', gender: 'female', spec: 'Adult Sisters Qaida & Salah Correction', rate: 275 },
  { name: 'Qari Abdullah Nasir', gender: 'male', spec: 'Nazra Quran & Juz Amma Memorization', rate: 250 },
  { name: 'Ustadha Sumayya Rashid', gender: 'female', spec: 'Kids Tajweed, Stories & Akhlaq', rate: 250 },
  { name: 'Ustadh Salman Haider', gender: 'male', spec: 'Weekend Intensive & Working Adults Quran', rate: 275 },
  { name: 'Ustadha Safiya Mahmood', gender: 'female', spec: 'Arabic Reading & Female Hifz', rate: 300 },
  { name: 'Qari Talha Zubair', gender: 'male', spec: '1-on-1 Hifz Murajaah & Tajweed', rate: 300 },
  { name: 'Ustadha Amina Kareem', gender: 'female', spec: 'Spoken Arabic & Word-by-Word Quran', rate: 275 },
  { name: 'Ustadh Daniyal Raza', gender: 'male', spec: 'Youth Islamic Studies & Quran Fluency', rate: 250 },
  { name: 'Ustadha Ruqayyah Imran', gender: 'female', spec: 'Beginner Qaida & Gentle Tajweed', rate: 250 },
];

const TEACHER_SLOT_HOURS = [
  '8:00 AM', '9:00 AM', '10:00 AM', '11:00 AM', '2:00 PM',
  '3:00 PM', '4:00 PM', '5:00 PM', '6:00 PM', '7:00 PM',
  '8:00 PM', '9:00 PM',
];

const MILESTONES_ACTIVE = [
  'Noorani Qaida Lesson 9 (Haroof-e-Maddah)',
  'Noorani Qaida Lesson 14 (Sukoon & Jazm)',
  'Surah Al-Baqarah · Juz 2 Tajweed Fluency',
  'Surah Yasin & Makharij Mastery',
  'Juz Amma Memorization · Surah An-Naba',
  'Hifz Revision · Juz 1–6 (Manzil Check)',
  'Spoken Arabic Stage 2 · Daily Dialogues',
  'Arabic Grammar · Verbs & Sentence Structure',
  'Surah Al-Kahf · Ghunnah & Idgham Rules',
  'Islamic Studies · Pillars of Salah & Duas',
];

const SABAQ_TOPICS = [
  'Noorani Qaida Lesson 10 · Tanween & Maddah Practice',
  'Surah Al-Mulk (Ayat 1–15) · Izhar & Ikhfa Check',
  'Surah Al-Baqarah (Ayat 142–157) · Fluent Recitation',
  'Hifz New Sabaq (Half Page) + Previous Manzil',
  'Spoken Arabic Dialogue · Shopping & Greetings',
  'Arabic Verb Conjugation (Past & Present Tense)',
  'Juz Amma Revision · Surah Al-A’la to Ad-Duha',
  'Tajweed Drill · Qalqalah & Heavy Letters (Tafkheem)',
];

const COMPLETED_REASONS = [
  'Successfully completed Full Quran Reading with Tajweed (Khatam)',
  'Graduated Noorani Qaida & Transitioned to Fluent Quran Recitation',
  'Completed 30th Juz Memorization & Passed Final Assessment',
  'Completed 1-Year Spoken Arabic & Grammar Mastery Track',
];

const LEFT_REASONS = [
  'Paused due to full-time university/school timetable shift',
  'Family relocated internationally — requested pause after 8 months',
  'Completed Ramadan intensive goal and paused recurring classes',
  'Switched to local weekend madrasah classes in home city',
];

export function seedRealisticAcademyData(db: AcademyDatabase): void {
  const demoPassword = process.env.DEMO_PORTAL_PASSWORD?.trim() || 'Alfurqan@2025';
  const sharedCred = fastHashedCredential(demoPassword);

  const nowIso = new Date().toISOString();
  const todayIso = isoDateDaysOffset(0);
  const currentMonthKey = monthKeyOffset(0);
  const prevMonthKey = monthKeyOffset(1);

  const users: PortalUser[] = [];
  const schedules: ClassSchedule[] = [];
  const lessonLogs: LessonLog[] = [];
  const makeUpClasses: MakeUpClassRecord[] = [];
  const feeLedger: FeeMonthRecord[] = [];
  const feeReminders: FeeReminderRecord[] = [];
  const invoices: InvoiceRecord[] = [];
  const payments: PaymentRecord[] = [];
  const teacherSalaries: TeacherSalaryRecord[] = [];
  const financeTransactions: FinanceTransaction[] = [];
  const certificates: CertificateRecord[] = [];
  const progressReports: ProgressReportRecord[] = [];
  const leads: LeadRecord[] = [];
  const parentMessages: ParentMessageRecord[] = [];
  const notifications: PortalNotification[] = [];

  // 1. Seed 3 Managers
  const managerDefs = [
    { name: 'Zayd Al-Mansoor', email: 'manager1@alfurqan.academy', locIdx: 5 },
    { name: 'Amina Siddiqui', email: 'manager2@alfurqan.academy', locIdx: 2 },
    { name: 'Tariq Mahmood', email: 'manager3@alfurqan.academy', locIdx: 0 },
  ];
  const managers: PortalUser[] = managerDefs.map((m, idx) => {
    const loc = COUNTRY_PROFILES[m.locIdx];
    const u: PortalUser = {
      id: `mgr-${idx + 1}`,
      role: 'manager',
      fullName: m.name,
      email: m.email,
      phone: `${loc.dial} 300 410${idx + 1}20`,
      country: loc.country,
      timezone: loc.timezone,
      countryOrTimezone: `${loc.country} · ${loc.timezone}`,
      passwordSalt: sharedCred.salt,
      passwordHash: sharedCred.hash,
      visiblePassword: demoPassword,
      active: true,
      createdAt: isoDaysAgo(720 - idx * 30),
      updatedAt: nowIso,
    };
    users.push(u);
    return u;
  });

  // 2. Seed 3 Coordinators (each linked to one Manager)
  const coordinatorDefs = [
    { name: 'Bilal Qureshi', email: 'coordinator1@alfurqan.academy', locIdx: 0 },
    { name: 'Fatima Zahra', email: 'coordinator2@alfurqan.academy', locIdx: 2 },
    { name: 'Hassan Raza', email: 'coordinator3@alfurqan.academy', locIdx: 3 },
  ];
  const coordinators: PortalUser[] = coordinatorDefs.map((c, idx) => {
    const loc = COUNTRY_PROFILES[c.locIdx];
    const u: PortalUser = {
      id: `coord-${idx + 1}`,
      role: 'coordinator',
      fullName: c.name,
      email: c.email,
      phone: `${loc.dial} 312 880${idx + 1}40`,
      country: loc.country,
      timezone: loc.timezone,
      countryOrTimezone: `${loc.country} · ${loc.timezone}`,
      passwordSalt: sharedCred.salt,
      passwordHash: sharedCred.hash,
      visiblePassword: demoPassword,
      active: true,
      assignedManagerId: managers[idx % managers.length]?.id,
      createdAt: isoDaysAgo(690 - idx * 25),
      updatedAt: nowIso,
    };
    users.push(u);
    return u;
  });

  // 2b. Seed Accountant Account
  users.push({
    id: 'acc-1',
    role: 'accountant',
    fullName: 'Saadullah Siddiqui (Chief Accountant)',
    email: 'accountant1@alfurqan.academy',
    phone: '+92 321 7744100',
    country: 'Pakistan',
    timezone: 'Asia/Karachi (PKT UTC+05:00)',
    countryOrTimezone: 'Pakistan · Asia/Karachi (PKT UTC+05:00)',
    passwordSalt: sharedCred.salt,
    passwordHash: sharedCred.hash,
    visiblePassword: demoPassword,
    active: true,
    createdAt: isoDaysAgo(680),
    updatedAt: nowIso,
  });

  // 3. Seed 20 Teachers (each assigned to a Coordinator)
  const defaultBlockedNight = ['00:00', '01:00', '02:00', '03:00', '04:00', '05:00'];
  const teachers: PortalUser[] = TEACHER_PROFILES.map((tp, idx) => {
    const loc = COUNTRY_PROFILES[idx % 2 === 0 ? 6 : 5];
    const slugName = tp.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const u: PortalUser = {
      id: `tch-${idx + 1}`,
      role: 'teacher',
      fullName: tp.name,
      email: `teacher${idx + 1}@alfurqan.academy`,
      phone: `+92 321 550${String(idx + 10).padStart(2, '0')}9`,
      country: 'Pakistan',
      timezone: 'Asia/Karachi (PKT UTC+05:00)',
      countryOrTimezone: `Pakistan · Asia/Karachi (PKT UTC+05:00)`,
      passwordSalt: sharedCred.salt,
      passwordHash: sharedCred.hash,
      visiblePassword: demoPassword,
      active: true,
      specialty: tp.spec,
      defaultMeetingLink: `https://meet.jit.si/alfurqan-${slugName}`,
      hourlyRatePkr: tp.rate,
      assignedCoordinatorId: coordinators[idx % coordinators.length]?.id,
      teacherWeeklyAvailability: {
        Mon: [...defaultBlockedNight],
        Tue: [...defaultBlockedNight],
        Wed: [...defaultBlockedNight],
        Thu: [...defaultBlockedNight],
        Fri: [...defaultBlockedNight],
        Sat: [...defaultBlockedNight],
        Sun: [...defaultBlockedNight, '22:00', '23:00'],
      },
      createdAt: isoDaysAgo(730 - idx * 14),
      updatedAt: nowIso,
    };
    void loc;
    users.push(u);
    return u;
  });

  const selfPacedIds = db.selfPacedCourses.map((c) => c.id);
  const interactiveIds = db.interactiveCourses.map((c) => c.id);

  // 4. Seed 200 Active Live Students + Weekly Schedules
  const activeStudents: PortalUser[] = [];
  for (let i = 0; i < 200; i += 1) {
    const teacher = teachers[i % teachers.length];
    const coordinator =
      coordinators.find((c) => c.id === teacher.assignedCoordinatorId) ||
      coordinators[i % coordinators.length];
    const loc = COUNTRY_PROFILES[i % COUNTRY_PROFILES.length];
    const plan = TUITION_PLAN_LABELS[i % TUITION_PLAN_LABELS.length];
    const courseTitle = COURSE_TITLES[i % COURSE_TITLES.length];
    const isGirl = i % 2 === 1;
    const firstName = isGirl
      ? FEMALE_FIRST_NAMES[i % FEMALE_FIRST_NAMES.length]
      : MALE_FIRST_NAMES[i % MALE_FIRST_NAMES.length];
    const lastName = FAMILY_LAST_NAMES[Math.floor(i / 2) % FAMILY_LAST_NAMES.length];
    const enrolledDaysAgo = 14 + ((i * 19) % 710); // Spanning 2 years

    // Fee distribution for current month: 152 Paid, 26 Unpaid · Due, 14 Overdue, 8 Pending Verification
    let currentFeeStatus: FeeLedgerStatus = 'Paid';
    let tuitionStatus: TuitionBillingStatus = 'Active · Paid';
    if (i >= 152 && i < 178) {
      currentFeeStatus = 'Unpaid · Due';
      tuitionStatus = 'Payment Due';
    } else if (i >= 178 && i < 192) {
      currentFeeStatus = 'Overdue';
      tuitionStatus = 'Payment Due';
    } else if (i >= 192) {
      currentFeeStatus = 'Pending Verification';
      tuitionStatus = 'Pending Verification';
    }

    const extraRecorded =
      i % 8 === 0 && selfPacedIds.length > 0
        ? [selfPacedIds[i % selfPacedIds.length]]
        : [];
    const hasAppPass = i % 6 === 0 && interactiveIds.length > 0;
    const classDuration: 30 | 40 | 60 = i % 5 === 0 ? 40 : 30;
    const isAdultStudent = i % 10 === 0;

    const student: PortalUser = {
      id: `stu-${i + 1}`,
      role: 'student',
      fullName: `${firstName} ${lastName}`,
      email: `student${i + 1}@alfurqan.academy`,
      phone: `${loc.dial} 555 ${String(1000 + i).padStart(4, '0')}`,
      country: loc.country,
      timezone: loc.timezone,
      countryOrTimezone: `${loc.country} · ${loc.timezone}`,
      passwordSalt: sharedCred.salt,
      passwordHash: sharedCred.hash,
      visiblePassword: demoPassword,
      active: true,
      enrolledLiveClasses: true,
      studentStatus: 'active',
      courseTitle,
      assignedTeacherId: teacher.id,
      assignedCoordinatorId: coordinator.id,
      permanentMeetingCode: `afq-stu-${i + 1}`,
      currentMilestone: MILESTONES_ACTIVE[i % MILESTONES_ACTIVE.length],
      tuitionPlanName: plan.label,
      classDurationMinutes: classDuration,
      tuitionCurrency: loc.country.includes('United Kingdom')
        ? 'GBP'
        : loc.country.includes('Canada')
          ? 'CAD'
          : loc.country.includes('Australia')
            ? 'AUD'
            : 'USD',
      customMonthlyFeeUsd: plan.usd,
      applySiblingDiscount: false,
      isAdultStudent,
      tuitionStatus,
      meritPoints: 120 + ((i * 37) % 880),
      enrolledSelfPacedIds: extraRecorded,
      enrolledInteractiveCourseIds: hasAppPass ? [interactiveIds[0]] : [],
      appSubscriptionPlan: hasAppPass ? (i % 12 === 0 ? 'yearly' : 'monthly') : 'none',
      interactiveXp: hasAppPass ? 450 + ((i * 65) % 2400) : 0,
      completedInteractiveLessonIds: [],
      createdAt: isoDaysAgo(enrolledDaysAgo),
      updatedAt: nowIso,
    };
    activeStudents.push(student);
    users.push(student);

    // Assign non-overlapping teacher slot (each teacher has 10 students -> slots 0..9)
    const teacherStudentSlotIdx = Math.floor(i / teachers.length);
    const timeSlot = TEACHER_SLOT_HOURS[teacherStudentSlotIdx % TEACHER_SLOT_HOURS.length];
    const sch: ClassSchedule = {
      id: `sch-${i + 1}`,
      studentId: student.id,
      studentName: student.fullName,
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      courseTitle,
      daysOfWeek: [...plan.days],
      timeSlot,
      timezoneLabel: loc.timezone,
      durationMinutes: i % 5 === 0 ? 40 : 30,
      meetingLink: `#classroom/afq-stu-${i + 1}`,
      active: true,
      createdAt: student.createdAt,
      updatedAt: nowIso,
    };
    schedules.push(sch);

    // Current Month & Previous Month Fee Ledger + Invoices + Payments
    const curPaidDay = String(1 + (i % 6)).padStart(2, '0');
    const curPaidAt = `${currentMonthKey}-${curPaidDay}T14:20:00.000Z`;
    feeLedger.push({
      id: `fl-cur-${student.id}`,
      studentId: student.id,
      monthKey: currentMonthKey,
      status: currentFeeStatus,
      amountUsd: plan.usd,
      paymentMethod: currentFeeStatus === 'Paid' ? (i % 3 === 0 ? 'Debit / Credit Card' : 'PayPal Wallet') : undefined,
      referenceNote: currentFeeStatus === 'Paid' ? `PP-${currentMonthKey.replace('-', '')}-${1000 + i}` : undefined,
      paidAt: currentFeeStatus === 'Paid' ? curPaidAt : undefined,
      updatedAt: currentFeeStatus === 'Paid' ? curPaidAt : nowIso,
    });

    if (currentFeeStatus === 'Paid' && i < 65) {
      payments.push({
        id: `pay-cur-${i + 1}`,
        referenceId: `AFQ-PAY-${2400 + i}`,
        itemType: 'tuition',
        itemId: 'tuition-monthly',
        itemTitle: `${plan.label} (${currentMonthKey})`,
        payerName: `Parent of ${student.fullName}`,
        payerEmail: `parent${Math.floor(i / 2) + 1}@alfurqan.academy`,
        studentId: student.id,
        amountUsd: plan.usd,
        method: 'PayPal',
        paymentMethod: i % 3 === 0 ? 'Debit / Credit Card' : 'PayPal Wallet',
        status: 'Paid · Verified',
        createdAt: curPaidAt,
        updatedAt: curPaidAt,
      });
    }

    if (i < 90 || currentFeeStatus !== 'Paid') {
      const invStatus =
        currentFeeStatus === 'Paid'
          ? 'Paid'
          : currentFeeStatus === 'Overdue'
            ? 'Overdue'
            : 'Sent · Due';
      invoices.push({
        id: `inv-cur-${i + 1}`,
        invoiceNumber: `INV-${currentMonthKey.replace('-', '')}-${String(i + 1).padStart(3, '0')}`,
        studentId: student.id,
        studentName: student.fullName,
        recipientName: `Parent of ${student.fullName}`,
        recipientEmail: `parent${Math.floor(i / 2) + 1}@alfurqan.academy`,
        planOrTitle: plan.label,
        billingMonth: formatMonthLabelShort(currentMonthKey),
        amountUsd: plan.usd,
        discountPercent: i % 2 === 1 ? 10 : 0,
        finalAmountUsd: i % 2 === 1 ? Math.round(plan.usd * 0.9) : plan.usd,
        dueDate: `${currentMonthKey}-05`,
        notes: 'Monthly 1-on-1 Live Quran & Arabic Tuition',
        status: invStatus,
        sentAt: `${currentMonthKey}-01T09:00:00.000Z`,
        paidAt: currentFeeStatus === 'Paid' ? curPaidAt : undefined,
        createdAt: `${currentMonthKey}-01T09:00:00.000Z`,
        updatedAt: nowIso,
      });
    }

    // Previous month ledger (96% Paid)
    const prevPaidAt = `${prevMonthKey}-${String(2 + (i % 7)).padStart(2, '0')}T15:00:00.000Z`;
    const prevStatus: FeeLedgerStatus = i < 194 ? 'Paid' : 'Unpaid · Due';
    feeLedger.push({
      id: `fl-prev-${student.id}`,
      studentId: student.id,
      monthKey: prevMonthKey,
      status: prevStatus,
      amountUsd: plan.usd,
      paymentMethod: prevStatus === 'Paid' ? 'PayPal Wallet' : undefined,
      referenceNote: prevStatus === 'Paid' ? `PP-${prevMonthKey.replace('-', '')}-${1000 + i}` : undefined,
      paidAt: prevStatus === 'Paid' ? prevPaidAt : undefined,
      updatedAt: prevPaidAt,
    });

    // Historical months (2..5 months ago for sample cohort so charts span smoothly)
    for (let mb = 2; mb <= 5; mb += 1) {
      if (i % 3 === 0) {
        const mk = monthKeyOffset(mb);
        const hPaid = `${mk}-04T12:00:00.000Z`;
        feeLedger.push({
          id: `fl-m${mb}-${student.id}`,
          studentId: student.id,
          monthKey: mk,
          status: 'Paid',
          amountUsd: plan.usd,
          paymentMethod: 'PayPal Wallet',
          paidAt: hPaid,
          updatedAt: hPaid,
        });
      }
    }

    if (currentFeeStatus === 'Overdue' || currentFeeStatus === 'Unpaid · Due') {
      if (i % 3 === 0) {
        feeReminders.push({
          id: `rem-${i + 1}`,
          studentId: student.id,
          studentName: student.fullName,
          recipientName: `Parent of ${student.fullName}`,
          recipientEmail: `parent${Math.floor(i / 2) + 1}@alfurqan.academy`,
          monthKey: currentMonthKey,
          monthLabel: formatMonthLabelShort(currentMonthKey),
          amountUsd: plan.usd,
          tone: currentFeeStatus === 'Overdue' ? 'formal' : 'friendly',
          customNote: 'Gentle monthly tuition reminder from Alfurqan Academy Accounts.',
          emailSent: true,
          sentAt: isoDaysAgo(2),
          sentBy: 'Alfurqan Admin',
        });
      }
    }
  }

  // 5. Seed 18 Course-Completed Alumni + 14 Left-Academy Students (Separate Section)
  const formerStudents: PortalUser[] = [];
  for (let cIdx = 0; cIdx < 32; cIdx += 1) {
    const isCompleted = cIdx < 18;
    const status: StudentLifecycleStatus = isCompleted ? 'completed' : 'left';
    const teacher = teachers[cIdx % teachers.length];
    const coordinator = coordinators[cIdx % coordinators.length];
    const loc = COUNTRY_PROFILES[cIdx % COUNTRY_PROFILES.length];
    const courseTitle = COURSE_TITLES[cIdx % COURSE_TITLES.length];
    const firstName =
      cIdx % 2 === 0
        ? MALE_FIRST_NAMES[(cIdx + 4) % MALE_FIRST_NAMES.length]
        : FEMALE_FIRST_NAMES[(cIdx + 6) % FEMALE_FIRST_NAMES.length];
    const lastName = FAMILY_LAST_NAMES[(cIdx + 11) % FAMILY_LAST_NAMES.length];
    const changedDaysAgo = 8 + cIdx * 16;
    const changedIso = isoDaysAgo(changedDaysAgo);
    const enrolledDaysAgo = changedDaysAgo + 160 + (cIdx * 11);

    const former: PortalUser = {
      id: isCompleted ? `alu-${cIdx + 1}` : `left-${cIdx - 17}`,
      role: 'student',
      fullName: `${firstName} ${lastName}`,
      email: isCompleted
        ? `alumni${cIdx + 1}@alfurqan.academy`
        : `former${cIdx - 17}@alfurqan.academy`,
      phone: `${loc.dial} 555 ${String(3100 + cIdx)}`,
      country: loc.country,
      timezone: loc.timezone,
      countryOrTimezone: `${loc.country} · ${loc.timezone}`,
      passwordSalt: sharedCred.salt,
      passwordHash: sharedCred.hash,
      visiblePassword: demoPassword,
      active: false,
      enrolledLiveClasses: false,
      studentStatus: status,
      statusReason: isCompleted
        ? COMPLETED_REASONS[cIdx % COMPLETED_REASONS.length]
        : LEFT_REASONS[cIdx % LEFT_REASONS.length],
      statusChangedAt: changedIso,
      completedCourseTitle: isCompleted ? courseTitle : undefined,
      courseTitle,
      assignedTeacherId: teacher.id,
      assignedCoordinatorId: coordinator.id,
      permanentMeetingCode: isCompleted ? `afq-alu-${cIdx + 1}` : `afq-left-${cIdx - 17}`,
      currentMilestone: isCompleted ? 'Course Graduated · Certified' : 'Paused Enrollment',
      tuitionPlanName: 'Standard Plan · 3 Days/Week ($45)',
      tuitionStatus: 'Active · Paid',
      meritPoints: isCompleted ? 920 + cIdx * 15 : 310 + cIdx * 12,
      createdAt: isoDaysAgo(enrolledDaysAgo),
      updatedAt: changedIso,
    };
    formerStudents.push(former);
    users.push(former);

    // Paused archive schedule for history
    schedules.push({
      id: `sch-former-${cIdx + 1}`,
      studentId: former.id,
      studentName: former.fullName,
      teacherId: teacher.id,
      teacherName: teacher.fullName,
      courseTitle,
      daysOfWeek: ['Mon', 'Wed', 'Fri'],
      timeSlot: '7:00 PM',
      timezoneLabel: loc.timezone,
      durationMinutes: 30,
      meetingLink: `#classroom/${former.permanentMeetingCode}`,
      active: false,
      createdAt: former.createdAt,
      updatedAt: changedIso,
    });

    if (isCompleted) {
      certificates.push({
        id: `cert-${cIdx + 1}`,
        serialNumber: `AFQ-2025-${String(101 + cIdx)}`,
        studentId: former.id,
        studentName: former.fullName,
        courseTitle,
        categoryLabel: 'Course Completion & Tajweed Excellence',
        completionDate: changedIso.slice(0, 10),
        gradeLabel: cIdx % 3 === 0 ? 'Mumtaz (Distinction 98%)' : 'Jayyid Jiddan (94%)',
        issuedByName: 'Muhammad Usman · Founder & Principal',
        remarks: `Taught by ${teacher.fullName}. Completed with verified Tajweed fluency.`,
        emailedAt: changedIso,
        createdAt: changedIso,
      });
    }
  }

  // 6. Seed Parent Accounts (~172 parents linked to ALL active + former students; sibling families supported)
  const allStudents = [...activeStudents, ...formerStudents];
  const parents: PortalUser[] = [];
  let cursor = 0;
  let parentIndex = 1;
  while (cursor < allStudents.length) {
    // Pair siblings for roughly half of families, single child for others
    const groupSize = parentIndex % 3 !== 0 && cursor + 1 < allStudents.length ? 2 : 1;
    const childrenGroup = allStudents.slice(cursor, cursor + groupSize);
    cursor += groupSize;

    const firstChild = childrenGroup[0];
    const lastName = firstChild.fullName.split(' ').slice(1).join(' ') || 'Family';
    const parentFirst = parentIndex % 2 === 0 ? 'Tariq' : 'Nadia';
    const parentUser: PortalUser = {
      id: `par-${parentIndex}`,
      role: 'parent',
      fullName: `${parentFirst} ${lastName}`,
      email: `parent${parentIndex}@alfurqan.academy`,
      phone: firstChild.phone,
      country: firstChild.country,
      timezone: firstChild.timezone,
      countryOrTimezone: firstChild.countryOrTimezone,
      passwordSalt: sharedCred.salt,
      passwordHash: sharedCred.hash,
      visiblePassword: demoPassword,
      active: childrenGroup.some((c) => c.studentStatus === 'active'),
      linkedStudentIds: childrenGroup.map((c) => c.id),
      createdAt: firstChild.createdAt,
      updatedAt: nowIso,
    };
    parents.push(parentUser);
    users.push(parentUser);
    parentIndex += 1;
  }

  // 7. Seed Lesson Logs (Recent days + Today partial so Teacher Register & Classes Monitor work right away)
  const weekdayShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()];
  let todayMarkedCount = 0;
  for (let i = 0; i < schedules.length; i += 1) {
    const sch = schedules[i];
    if (!sch.active) {
      // Historical log for former student
      lessonLogs.push({
        id: `log-former-${i}`,
        studentId: sch.studentId,
        studentName: sch.studentName,
        teacherId: sch.teacherId,
        teacherName: sch.teacherName,
        date: isoDateDaysOffset(-25 - (i % 40)),
        attendance: 'Present',
        lessonCovered: 'Final Khatam Assessment & Dua Completion',
        homework: 'Continue daily 1-page Quran revision',
        teacherNotes: 'MashaAllah consistent progress throughout enrollment.',
        tajweedRating: 5,
        homeworkCompleted: true,
        createdAt: isoDaysAgo(25 + (i % 40)),
      });
      continue;
    }

    // Recent classes across past 14 days in current month for each active student
    const pastOffsets = [-2, -5, -8, -11];
    pastOffsets.forEach((offset, k) => {
      const logDate = isoDateDaysOffset(offset);
      const att: AttendanceStatus =
        (i + k) % 19 === 0
          ? 'Absent'
          : (i + k) % 15 === 0
            ? 'Late'
            : (i + k) % 23 === 0
              ? 'Make-Up'
              : 'Present';
      lessonLogs.push({
        id: `log-${sch.studentId}-${k}`,
        studentId: sch.studentId,
        studentName: sch.studentName,
        teacherId: sch.teacherId,
        teacherName: sch.teacherName,
        date: logDate,
        attendance: att,
        lessonCovered: SABAQ_TOPICS[(i + k) % SABAQ_TOPICS.length],
        homework:
          att === 'Absent'
            ? 'Review missed Surah lines before make-up class'
            : 'Practice today’s lesson 5 times aloud with Tajweed',
        dueDate: isoDateDaysOffset(offset + 2),
        teacherNotes:
          att === 'Present'
            ? 'Clear pronunciation of Madd and Makharij letters.'
            : att === 'Late'
              ? 'Joined 6 minutes late; covered full Sabaq.'
              : 'Notified parent; make-up arranged.',
        tajweedRating: att === 'Absent' ? 3 : ((i + k) % 2) + 4,
        homeworkCompleted: att === 'Present' && (i + k) % 4 !== 0,
        createdAt: isoDaysAgo(Math.abs(offset)),
      });
    });

    // Mark ~35% of TODAY's scheduled classes as already completed, leaving ~65% open for live marking
    if (sch.daysOfWeek.includes(weekdayShort)) {
      if (todayMarkedCount % 3 === 0) {
        lessonLogs.push({
          id: `log-today-${sch.studentId}`,
          studentId: sch.studentId,
          studentName: sch.studentName,
          teacherId: sch.teacherId,
          teacherName: sch.teacherName,
          date: todayIso,
          attendance: todayMarkedCount % 9 === 0 ? 'Late' : 'Present',
          lessonCovered: SABAQ_TOPICS[i % SABAQ_TOPICS.length],
          homework: 'Memorize next 5 ayat and revise Tajweed rules',
          dueDate: isoDateDaysOffset(2),
          teacherNotes: 'Excellent focus during today’s live 1-on-1 session.',
          tajweedRating: 5,
          homeworkCompleted: true,
          createdAt: nowIso,
        });
      }
      todayMarkedCount += 1;
    }
  }

  // 8. Seed Make-Up Classes (~14 sessions, including today & upcoming)
  for (let m = 0; m < 14; m += 1) {
    const stu = activeStudents[m * 11];
    const tch = teachers.find((t) => t.id === stu.assignedTeacherId) || teachers[0];
    const par = parents.find((p) => p.linkedStudentIds?.includes(stu.id));
    makeUpClasses.push({
      id: `mk-${m + 1}`,
      teacherId: tch.id,
      teacherName: tch.fullName,
      studentId: stu.id,
      studentName: stu.fullName,
      parentId: par?.id,
      originalDate: isoDateDaysOffset(-3 - m),
      makeUpDate: m < 4 ? todayIso : isoDateDaysOffset(m - 2),
      timeSlot: m < 4 ? '8:30 PM' : '6:30 PM',
      durationMinutes: 30,
      courseTitle: stu.courseTitle || 'Quran Reading with Tajweed',
      meetingLink: tch.defaultMeetingLink || 'https://meet.jit.si/alfurqan-makeup',
      reason: 'Rescheduled due to family travel / school exam conflict',
      status: m >= 10 ? 'Completed' : 'Scheduled',
      createdAt: isoDaysAgo(3),
    });
  }

  // 9. Seed 24 Months of Teacher Salaries & Finance P&L History
  for (let mBack = 23; mBack >= 0; mBack -= 1) {
    const mk = monthKeyOffset(mBack);
    let totalMonthRevenueUsd = 0;
    let totalMonthSalaryPkr = 0;

    // Approximate active cohort size growing over 2 years (from ~85 students 24m ago -> 200 now)
    const cohortFactor = 0.45 + ((23 - mBack) / 23) * 0.55;
    totalMonthRevenueUsd = Math.round(200 * cohortFactor * 46);

    teachers.forEach((tch, tIdx) => {
      const baseHours = Math.round((42 + (tIdx % 5) * 8) * cohortFactor * 10) / 10;
      const rate = tch.hourlyRatePkr || 275;
      const totalPkr = Math.round(baseHours * rate);
      totalMonthSalaryPkr += totalPkr;

      // Save explicit payout records for past 23 months (Paid) + first 8 teachers in current month
      if (mBack > 0 || tIdx < 8) {
        const paidAt = `${mk}-28T16:00:00.000Z`;
        teacherSalaries.push({
          id: `sal-${mk}-${tch.id}`,
          teacherId: tch.id,
          teacherName: tch.fullName,
          monthKey: mk,
          attendedSessions: Math.round(baseHours * 1.6),
          loggedHours: baseHours,
          hourlyRatePkrSnapshot: rate,
          bonusPkr: mBack === 0 && tIdx % 4 === 0 ? 1500 : 0,
          deductionPkr: 0,
          totalSalaryPkr: totalPkr + (mBack === 0 && tIdx % 4 === 0 ? 1500 : 0),
          status: mBack > 0 ? 'Paid' : tIdx < 5 ? 'Paid' : 'Unpaid',
          paymentMethod: mBack > 0 || tIdx < 5 ? 'Bank Transfer (Meezan / SadaPay)' : undefined,
          referenceNote: mBack > 0 || tIdx < 5 ? `SAL-${mk.replace('-', '')}-${tIdx + 1}` : undefined,
          paidAt: mBack > 0 || tIdx < 5 ? paidAt : undefined,
          updatedAt: paidAt,
        });
      }
    });

    // Finance Transactions for each of the 24 months
    financeTransactions.push({
      id: `fin-inc-${mk}`,
      type: 'income',
      category: 'Monthly Live Tuition Collection',
      title: `Tuition Collection · ${formatMonthLabelShort(mk)}`,
      monthKey: mk,
      date: `${mk}-15`,
      originalCurrency: 'USD',
      originalAmount: totalMonthRevenueUsd,
      exchangeRateToPkr: 278,
      amountPkr: totalMonthRevenueUsd * 278,
      notes: 'Aggregated monthly tuition verified via PayPal & Card',
      createdAt: `${mk}-15T12:00:00.000Z`,
      updatedAt: `${mk}-15T12:00:00.000Z`,
    });

    if (mBack > 0) {
      financeTransactions.push({
        id: `fin-sal-${mk}`,
        type: 'expense',
        category: 'Teacher Salaries Payout',
        title: `All 20 Teachers Monthly Payroll · ${formatMonthLabelShort(mk)}`,
        monthKey: mk,
        date: `${mk}-28`,
        originalCurrency: 'PKR',
        originalAmount: totalMonthSalaryPkr,
        exchangeRateToPkr: 1,
        amountPkr: totalMonthSalaryPkr,
        createdAt: `${mk}-28T16:00:00.000Z`,
        updatedAt: `${mk}-28T16:00:00.000Z`,
      });
    }

    financeTransactions.push({
      id: `fin-ops-${mk}`,
      type: 'expense',
      category: mBack % 2 === 0 ? 'Ads Cost (Meta / Google)' : 'Electricity & Internet Bills',
      title:
        mBack % 2 === 0
          ? `Student Enrollment Campaigns · ${formatMonthLabelShort(mk)}`
          : `Fiber Internet, Zoom & Hosting Ops · ${formatMonthLabelShort(mk)}`,
      monthKey: mk,
      date: `${mk}-20`,
      originalCurrency: 'PKR',
      originalAmount: mBack % 2 === 0 ? 68000 : 42000,
      exchangeRateToPkr: 1,
      amountPkr: mBack % 2 === 0 ? 68000 : 42000,
      createdAt: `${mk}-20T12:00:00.000Z`,
      updatedAt: `${mk}-20T12:00:00.000Z`,
    });
  }

  // 10. Seed Progress Reports (~40 reports)
  for (let r = 0; r < 40; r += 1) {
    const stu = activeStudents[r * 4];
    const tch = teachers.find((t) => t.id === stu.assignedTeacherId) || teachers[0];
    progressReports.push({
      id: `rep-${r + 1}`,
      studentId: stu.id,
      studentName: stu.fullName,
      teacherId: tch.id,
      teacherName: tch.fullName,
      periodType: r % 2 === 0 ? 'monthly' : 'weekly',
      periodLabel: r % 2 === 0 ? formatMonthLabelShort(prevMonthKey) : 'Week 1 · Current Term',
      tajweedScore: r % 3 === 0 ? 5 : 4,
      attendanceSummary: '11/12 classes attended (92%)',
      sabaqCovered: SABAQ_TOPICS[r % SABAQ_TOPICS.length],
      strengths: 'Strong letter articulation (Makharij) and punctual attendance.',
      areasToImprove: 'Continue practicing elongated Madd durations (4–5 counts).',
      remarks: 'Alhamdulillah steady and heartening improvement!',
      sentBy: tch.fullName,
      createdAt: isoDaysAgo(4 + r),
    });
  }

  // 11. Seed Trial & Contact Leads (~22 leads for Coordinator/Manager/Admin Trial Matcher)
  const sampleLeadSlots = [
    '5:00 PM',
    'After-school (3:30–7:30 PM)',
    'Morning (8:00 AM–12:00 PM)',
    'Evening (7:00–10:00 PM)',
    '4:00 PM',
    'Weekend (Sat–Sun Flexible)',
  ];
  for (let l = 0; l < 22; l += 1) {
    const loc = COUNTRY_PROFILES[l % COUNTRY_PROFILES.length];
    const isNewTrial = l < 8;
    const isScheduled = l >= 8 && l < 14;
    const coord = coordinators[l % coordinators.length];
    const tch = teachers[l % teachers.length];
    leads.push({
      id: `lead-${l + 1}`,
      referenceId: `AFQ-TRL-${901 + l}`,
      type: l % 5 === 4 ? 'contact' : 'trial',
      status: isNewTrial ? 'new' : isScheduled ? 'scheduled' : l < 19 ? 'enrolled' : 'archived',
      fullName: `${l % 2 === 0 ? MALE_FIRST_NAMES[l % MALE_FIRST_NAMES.length] : FEMALE_FIRST_NAMES[l % FEMALE_FIRST_NAMES.length]} ${FAMILY_LAST_NAMES[(l + 7) % FAMILY_LAST_NAMES.length]}`,
      email: `inquiry${l + 1}@example.com`,
      phone: `${loc.dial} 555 88${String(10 + l)}`,
      regionOrCountry: loc.country,
      preferredTimezone: loc.timezone,
      courseTitle: COURSE_TITLES[l % COURSE_TITLES.length],
      learnerType: l % 3 === 0 ? 'Adult Sister' : 'Child (Ages 4–12)',
      tutorGender: l % 3 === 0 ? 'Female Teacher Only' : l % 3 === 1 ? 'Male Teacher Only' : 'Either',
      preferredSlot: sampleLeadSlots[l % sampleLeadSlots.length],
      notesOrMessage: 'Looking for structured 1-on-1 Quran classes 3 days a week.',
      assignedCoordinatorId: !isNewTrial ? coord.id : undefined,
      assignedCoordinatorName: !isNewTrial ? coord.fullName : undefined,
      assignedTeacherId: isScheduled || l >= 14 ? tch.id : undefined,
      assignedTeacherName: isScheduled || l >= 14 ? tch.fullName : undefined,
      permanentMeetingCode: `afq-lead-${l + 1}`,
      createdAt: isoDaysAgo(l * 3),
      updatedAt: isoDaysAgo(l),
    });
  }

  // 12. Seed Parent Direct Messages & Portal Notifications
  for (let pm = 0; pm < 10; pm += 1) {
    const parent = parents[pm * 6];
    const childId = parent.linkedStudentIds?.[0];
    const child = allStudents.find((s) => s.id === childId);
    const coord = coordinators[pm % coordinators.length];
    parentMessages.push({
      id: `pm-${pm + 1}`,
      parentId: parent.id,
      parentName: parent.fullName,
      parentEmail: parent.email,
      studentId: child?.id,
      studentName: child?.fullName,
      coordinatorId: coord.id,
      subject:
        pm % 3 === 0
          ? 'Request to shift weekday timing by 30 minutes'
          : pm % 3 === 1
            ? 'Holiday break notice & make-up class query'
            : 'Monthly Tajweed progress feedback',
      message: `Assalamu Alaikum, could you please assist with ${child?.fullName || 'our child'}'s upcoming schedule and share feedback from the teacher? JazakumAllahu Khayran.`,
      status: pm < 4 ? 'Open' : pm < 8 ? 'Replied' : 'Resolved',
      replies:
        pm >= 4
          ? [
              {
                id: `pmr-${pm + 1}`,
                senderId: coord.id,
                senderName: coord.fullName,
                senderRole: 'coordinator',
                body: 'Wa Alaikum Assalam! Thank you for reaching out. We have updated the teacher note and confirmed your preferred slot.',
                createdAt: isoDaysAgo(1),
              },
            ]
          : [],
      createdAt: isoDaysAgo(pm + 1),
      updatedAt: isoDaysAgo(pm >= 4 ? 1 : pm + 1),
    });
  }

  notifications.push(
    {
      id: 'notif-1',
      recipientRole: 'admin',
      title: '8 New Trial Class Requests Pending',
      message: 'New student inquiries from USA, UK, Canada & UAE are ready for teacher matching.',
      category: 'trial',
      targetTab: 'leads',
      readByUserIds: [],
      createdAt: isoDaysAgo(0, 9),
    },
    {
      id: 'notif-2',
      recipientRole: 'admin',
      title: '14 Overdue Monthly Tuition Accounts',
      message: 'Send automated payment reminders from Fee Details for the current billing cycle.',
      category: 'fee',
      targetTab: 'fee-details',
      readByUserIds: [],
      createdAt: isoDaysAgo(1, 10),
    },
    {
      id: 'notif-3',
      recipientRole: 'manager',
      title: 'Daily Operations Summary · 200 Active Students',
      message: '20 teachers and 3 coordinators have active 1-on-1 classes scheduled today.',
      category: 'system',
      targetTab: 'monitor',
      readByUserIds: [],
      createdAt: isoDaysAgo(0, 8),
    },
    {
      id: 'notif-4',
      recipientRole: 'coordinator',
      title: '4 Open Parent Schedule Messages',
      message: 'Review incoming parent inquiries and coordinate make-up slots.',
      category: 'message',
      targetTab: 'messages',
      readByUserIds: [],
      createdAt: isoDaysAgo(0, 11),
    },
    {
      id: 'notif-5',
      recipientRole: 'teacher',
      title: 'Today’s Attendance Register Ready',
      message: 'Please mark today’s live 1-on-1 attendance and attach homework inside Attendance Register.',
      category: 'system',
      targetTab: 'attendance',
      readByUserIds: [],
      createdAt: isoDaysAgo(0, 7),
    }
  );

  db.portalUsers = users;
  db.schedules = schedules;
  db.lessonLogs = lessonLogs;
  db.makeUpClasses = makeUpClasses;
  db.feeLedger = feeLedger;
  db.feeReminders = feeReminders;
  db.invoices = invoices;
  db.payments = payments;
  db.teacherSalaries = teacherSalaries;
  db.financeTransactions = financeTransactions;
  db.certificates = certificates;
  db.progressReports = progressReports;
  db.leads = leads;
  db.parentMessages = parentMessages;
  db.notifications = notifications;
}
