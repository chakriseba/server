import { prisma } from '../src/app/lib/prisma';

const ORG_TYPE_FIXES: Array<{ id: string; type: string }> = [
  // Misclassified government / army
  { id: '2e2704fd-664b-4813-a58c-ed84ffe769a9', type: 'govt' }, // বাংলাদেশ সেনাবাহিনী
  // Banks
  { id: 'ee9ed972-4a4c-46b6-9a7c-84dd8ea997eb', type: 'bank' }, // BRAC Bank PLC
  { id: '1d45442f-2155-4c56-852d-5187ed80f01d', type: 'bank' }, // Dutch-Bangla Bank PLC
  // NGOs
  { id: '644ee8c8-18b1-43f9-8d62-f085bcc10f78', type: 'ngo' }, // ASA Bangladesh
  { id: '08ae14be-83d4-408e-a082-c7207b4ce62d', type: 'ngo' }, // TMSS Bangladesh
  // Private companies
  { id: '68efe60e-02ce-4e0f-84c9-5a6762bf3a59', type: 'private' }, // Datavance BD Ltd
  { id: 'e4177637-b962-45e9-a817-6f6fc1c65bdf', type: 'private' }, // Data Edge Limited
  { id: 'fdedcf06-9baa-4953-8f9c-cee73ef02b2c', type: 'private' }, // SDC Overseas Training & Testing Centre Ltd.
  { id: '17466ac1-1567-43d7-9b7e-17887521cfaf', type: 'private' }, // Radiant Care Limited
  { id: '6da8256a-ad87-4c2f-afe8-1ab8e68f88f3', type: 'private' }, // Brain Station 23 PLC
  { id: '864e9c01-6753-47a4-9c3d-3891d8964a16', type: 'private' }, // Walton Hi-Tech Industries PLC
  { id: '49fdb5ca-a767-43b3-915a-83bc87c1340d', type: 'private' }, // TigerIT Bangladesh
  { id: '3315f2d8-780d-418d-82c7-e29efac0dff1', type: 'private' }, // Grameenphone Ltd.
];

const SEED_QUESTIONS = [
  {
    category: 'বাংলা',
    question: 'বাংলা ভাষার আদি নিদর্শন কোনটি?',
    options: ['শ্রীকৃষ্ণকীর্তন', 'চর্যাপদ', 'মঙ্গলকাব্য', 'বৈষ্ণব পদাবলী'],
    correctIndex: 1,
    explanation: 'চর্যাপদ বাংলা ভাষা ও সাহিত্যের প্রাচীনতম নিদর্শন।',
    examYear: 2024,
    organization: 'বিসিএস',
  },
  {
    category: 'বাংলা',
    question: '"গীতাঞ্জলি" কাব্যগ্রন্থের রচয়িতা কে?',
    options: ['কাজী নজরুল ইসলাম', 'জসীমউদ্দীন', 'রবীন্দ্রনাথ ঠাকুর', 'মাইকেল মধুসূদন দত্ত'],
    correctIndex: 2,
    explanation: 'রবীন্দ্রনাথ ঠাকুর ১৯১৩ সালে গীতাঞ্জলির জন্য নোবেল পুরস্কার পান।',
    examYear: 2024,
    organization: 'প্রাথমিক শিক্ষক নিয়োগ',
  },
  {
    category: 'বাংলা',
    question: '"সন্ধি" ব্যাকরণের কোন অংশে আলোচিত হয়?',
    options: ['ধ্বনিতত্ত্ব', 'শব্দতত্ত্ব', 'বাক্যতত্ত্ব', 'অর্থতত্ত্ব'],
    correctIndex: 0,
    explanation: 'পাশাপাশি দুটি ধ্বনির মিলনই সন্ধি, তাই এটি ধ্বনিতত্ত্বের আলোচ্য বিষয়।',
    examYear: 2023,
    organization: 'বিসিএস',
  },
  {
    category: 'ইংরেজি',
    question: 'Choose the correct synonym of "Benevolent".',
    options: ['Cruel', 'Kind', 'Selfish', 'Angry'],
    correctIndex: 1,
    explanation: '"Benevolent" means well-meaning and kindly.',
    examYear: 2024,
    organization: 'বাংলাদেশ ব্যাংক',
  },
  {
    category: 'ইংরেজি',
    question: 'He has been living in Dhaka ___ 2018.',
    options: ['for', 'from', 'since', 'by'],
    correctIndex: 2,
    explanation: 'Use "since" with a specific starting point in time.',
    examYear: 2024,
    organization: 'বিসিএস',
  },
  {
    category: 'ইংরেজি',
    question: 'Which spelling is correct?',
    options: ['Accomodation', 'Accommodation', 'Acommodation', 'Acomodation'],
    correctIndex: 1,
    explanation: 'Correct spelling uses double "c" and double "m": Accommodation.',
    examYear: 2023,
    organization: 'ব্যাংক নিয়োগ',
  },
  {
    category: 'গণিত',
    question: 'একটি সংখ্যা থেকে ৪০% বিয়োগ করলে ৩০ হয়। সংখ্যাটি কত?',
    options: ['৪০', '৪৫', '৫০', '৬০'],
    correctIndex: 2,
    explanation: '৬০% = ৩০ হলে ১০০% = (৩০ ÷ ৬০) × ১০০ = ৫০।',
    examYear: 2024,
    organization: 'ব্যাংক নিয়োগ',
  },
  {
    category: 'গণিত',
    question: 'দুটি ক্রমিক জোড় সংখ্যার যোগফল ১৮ হলে বড় সংখ্যাটি কত?',
    options: ['৮', '১০', '১২', '১৪'],
    correctIndex: 1,
    explanation: 'সংখ্যা দুটি ৮ ও ১০; তাই বড় সংখ্যাটি ১০।',
    examYear: 2023,
    organization: 'প্রাথমিক শিক্ষক নিয়োগ',
  },
  {
    category: 'গণিত',
    question: 'সমকোণী ত্রিভুজের সমকোণের বিপরীত বাহুকে কী বলে?',
    options: ['লম্ব', 'ভূমি', 'অতিভুজ', 'কর্ণ'],
    correctIndex: 2,
    explanation: 'সমকোণী ত্রিভুজে ৯০° কোণের বিপরীত ও বৃহত্তম বাহুকে অতিভুজ বলে।',
    examYear: 2024,
    organization: 'বিসিএস',
  },
  {
    category: 'সাধারণ জ্ঞান',
    question: 'বাংলাদেশের জাতীয় সংসদের আসন সংখ্যা কতটি?',
    options: ['৩০০টি', '৩৩০টি', '৩৪৫টি', '৩৫০টি'],
    correctIndex: 3,
    explanation: 'নির্বাচিত ৩০০টি ও সংরক্ষিত নারী আসন ৫০টিসহ মোট ৩৫০টি।',
    examYear: 2024,
    organization: 'বিসিএস',
  },
  {
    category: 'সাধারণ জ্ঞান',
    question: 'পদ্মা সেতুর মূল দৈর্ঘ্য কত কিলোমিটার?',
    options: ['৫.১৫ কিমি', '৬.১৫ কিমি', '৬.৫০ কিমি', '৭.১৫ কিমি'],
    correctIndex: 1,
    explanation: 'পদ্মা বহুমুখী সেতুর মূল দৈর্ঘ্য ৬.১৫ কিলোমিটার।',
    examYear: 2024,
    organization: 'প্রাথমিক শিক্ষক নিয়োগ',
  },
  {
    category: 'সাধারণ জ্ঞান',
    question: 'বাংলাদেশ ব্যাংকের বর্তমান প্রধান কার্যালয় কোথায় অবস্থিত?',
    options: ['ধানমন্ডি', 'গুলশান', 'মতিঝিল', 'আগারগাঁও'],
    correctIndex: 2,
    explanation: 'বাংলাদেশ ব্যাংকের প্রধান কার্যালয় ঢাকার মতিঝিলে অবস্থিত।',
    examYear: 2023,
    organization: 'বাংলাদেশ ব্যাংক',
  },
];

async function main() {
  let orgsUpdated = 0;
  for (const fix of ORG_TYPE_FIXES) {
    const res = await prisma.organization.updateMany({
      where: { id: fix.id },
      data: { type: fix.type },
    });
    orgsUpdated += res.count;
  }
  // Normalize remaining "government" -> "govt"
  const norm = await prisma.organization.updateMany({
    where: { type: 'government' },
    data: { type: 'govt' },
  });
  console.log(`ORG_FIXES_UPDATED=${orgsUpdated}, NORM_GOVT=${norm.count}`);

  // Seed questions if empty
  const existingQ = await prisma.question.count();
  if (existingQ === 0) {
    await prisma.question.createMany({ data: SEED_QUESTIONS });
    console.log(`QUESTIONS_SEEDED=${SEED_QUESTIONS.length}`);
  } else {
    console.log(`QUESTIONS_ALREADY_EXIST=${existingQ}`);
  }

  // Seed model tests if empty
  const existingMT = await prisma.modelTest.count();
  if (existingMT === 0) {
    const bcsQuestions = SEED_QUESTIONS.slice(0, 6).map((q, i) => ({
      id: `bcs-q-${i + 1}`,
      ...q,
    }));
    const bankQuestions = [
      SEED_QUESTIONS[3],
      SEED_QUESTIONS[4],
      SEED_QUESTIONS[5],
      SEED_QUESTIONS[6],
      SEED_QUESTIONS[11],
    ].map((q, i) => ({
      id: `bank-q-${i + 1}`,
      ...q,
    }));
    const primaryQuestions = [
      SEED_QUESTIONS[0],
      SEED_QUESTIONS[1],
      SEED_QUESTIONS[7],
      SEED_QUESTIONS[8],
      SEED_QUESTIONS[10],
    ].map((q, i) => ({
      id: `primary-q-${i + 1}`,
      ...q,
    }));

    await prisma.modelTest.createMany({
      data: [
        {
          id: 'mt-bcs-mini-2026',
          title: 'বিসিএস প্রিলিমিনারি মিনি মডেল টেস্ট ২০২৬',
          category: 'বিসিএস',
          description: 'বাংলা ও ইংরেজি বিষয়ে দ্রুত প্রস্তুতি যাচাইয়ের জন্য সংক্ষিপ্ত মডেল টেস্ট।',
          totalMarks: bcsQuestions.length,
          durationMinutes: 10,
          negativeMark: 0.25,
          isPublished: true,
          questions: bcsQuestions,
        },
        {
          id: 'mt-bank-mini-2026',
          title: 'ব্যাংক জব প্রিলিমিনারি মডেল টেস্ট ২০২৬',
          category: 'ব্যাংক',
          description: 'ইংরেজি, গণিত ও ব্যাংকিং সাধারণ জ্ঞানের সমন্বিত মডেল টেস্ট।',
          totalMarks: bankQuestions.length,
          durationMinutes: 10,
          negativeMark: 0.25,
          isPublished: true,
          questions: bankQuestions,
        },
        {
          id: 'mt-primary-mini-2026',
          title: 'প্রাথমিক শিক্ষক নিয়োগ মডেল টেস্ট ২০২৬',
          category: 'শিক্ষক নিয়োগ',
          description: 'বাংলা, গণিত ও সাধারণ জ্ঞানের ওপর ভিত্তি করে প্রাথমিক শিক্ষক নিয়োগ প্রস্তুতি টেস্ট।',
          totalMarks: primaryQuestions.length,
          durationMinutes: 10,
          negativeMark: 0.25,
          isPublished: true,
          questions: primaryQuestions,
        },
      ],
    });
    console.log('MODEL_TESTS_SEEDED=3');
  } else {
    console.log(`MODEL_TESTS_ALREADY_EXIST=${existingMT}`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
