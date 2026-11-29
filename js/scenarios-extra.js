/* ============================================================
   scenarios-extra.js — days added after the first eleven
   Same shape as js/data.js: the only hand-written judgement is the
   copy; refTir is measured by `npm run measure`.

   Two full days (a steroid course, a fasting day) and four short
   drills that isolate one classic mistake. `micro: true` keeps the
   drills out of the main grid and puts them in the mistake lab.
   ============================================================ */

export const EXTRA_SCENARIOS = [
  {
    id: 'steroidDay',
    title: 'Steroid Day',
    subtitle: 'Prednisone 40 mg',
    icon: '💊',
    tag: 'Steroids',
    refTir: 85,
    blurb: 'A short course of prednisone for an inflamed shoulder. The climb arrives after lunch, with no food to explain it.',
    startMin: 7 * 60,
    duration: 1440,
    rapid: 'aspart',
    basalMode: 'pump',
    profile: { weight: 78, isf: 42, icr: 10, basalRate: 0.9, startGlucose: 118, egpBaseline: 0.6 },
    startEffects: [{ type: 'egp', value: 0.22, dur: 540, label: 'Prednisone' }],
    goals: [
      'Stay in range through an afternoon rise you did not eat for',
      'Raise basal before the rise, not after it',
      'Keep the overnight steady on a day of extra liver glucose',
    ],
    intro: 'It is 07:00. A five-day course of prednisone starts today, 40 mg with breakfast. Steroids raise hepatic glucose output for most of the day, so the same food and the same insulin will not produce the same line. The rise will not be your fault, and it still has to be managed.',
    events: [
      {
        at: 70, kind: 'meal', title: 'Breakfast, and the first tablet',
        text: 'Yogurt and a banana, and the prednisone beside the plate. The tablet does its work over hours; nothing happens in the first ten minutes.',
        hint: 'Take the tablet with food. The glucose effect starts two to four hours later and lasts most of the day.',
        options: [
          { label: 'Yogurt and a banana', detail: '35 g carbs · GI 42', eat: [{ food: 'yogurt' }, { food: 'muz' }] },
          { label: 'Toast and eggs', detail: '25 g carbs · slower', eat: [{ food: 'tamBugday' }, { food: 'kahvaltiTabagi' }] },
          { label: 'Tea only', detail: 'The tablet on an empty stomach', eat: [{ food: 'cay' }] },
        ],
      },
      {
        at: 150, kind: 'moment', title: 'The pharmacy calls',
        text: 'The pharmacist asks whether you are checking more often this week. Prednisone is famous for exactly this: a quiet morning, then a stubborn afternoon.',
        options: [
          { label: 'Plan an extra check after lunch', detail: 'Nothing changes on the line yet', skip: true },
          { label: 'Skip the checks, you feel fine', detail: 'Feeling fine is not a reading', skip: true },
        ],
      },
      {
        at: 330, kind: 'meal', title: 'Lunch, without much appetite',
        text: 'Lentil soup and two slices of whole-wheat bread. Glucose has already moved up thirty points since breakfast, and you have not eaten since.',
        hint: 'The rise before this meal is the steroid, not the food. Cover the meal, and plan for the plateau rather than chasing it with corrections.',
        options: [
          { label: 'Soup and two slices', detail: '46 g carbs · low GI', eat: [{ food: 'mercimek' }, { food: 'tamBugday', n: 2 }] },
          { label: 'Soup only', detail: '20 g carbs', eat: [{ food: 'mercimek' }] },
          { label: 'Skip lunch', detail: 'The rise continues anyway', skip: true },
        ],
      },
      {
        at: 450, kind: 'moment', title: 'The afternoon climb',
        text: '14:30. 205 mg/dL and still rising slowly, with almost no insulin on board. This is the pattern the tablet makes: a long, flat push upward.',
        hint: 'A temporary basal of 120% for two hours leans against the push without a large bolus that would still be working at dinner.',
        options: [
          { label: 'Temporary basal 120% for two hours', detail: 'Leans against the rise', tempBasal: { percent: 120, dur: 120 } },
          { label: 'Wait and see', detail: 'The plateau may hold', skip: true },
        ],
      },
      {
        at: 690, kind: 'meal', title: 'Dinner',
        text: 'Rice pilaf and chicken salad. The afternoon plateau finally turned, and you are hungry.',
        options: [
          { label: 'Pilaf and chicken salad', detail: '51 g carbs', eat: [{ food: 'pilav' }, { food: 'tavukSalata' }] },
          { label: 'Chicken salad only', detail: '6 g carbs', eat: [{ food: 'tavukSalata' }] },
        ],
      },
      {
        at: 800, kind: 'moment', title: 'Evening, 190 and flat',
        text: '20:20. 190 mg/dL, steady for an hour. The steroid effect is fading but the day is not over, and a correction now will still be working at midnight.',
        options: [
          { label: 'Temporary basal 115% for three hours', detail: 'A gentle push, then normal', tempBasal: { percent: 115, dur: 180 } },
          { label: 'Leave it and recheck at bedtime', detail: 'Nothing changes now', skip: true },
        ],
      },
      {
        at: 1020, kind: 'moment', title: 'Before bed',
        text: '00:00. 148 mg/dL and drifting down. Tomorrow is another tablet at breakfast, and the same afternoon is waiting.',
        hint: 'Do not go to bed below 100 on a steroid day: the overnight push can hide a fall, and the morning tablet will raise it again.',
        options: [
          { label: 'Set an overnight alarm for 03:00', detail: 'The cheap insurance', skip: true },
          { label: 'Sleep through, the number looks fine', detail: 'One reading is not a trend', skip: true },
        ],
      },
    ],
  },

  {
    id: 'fastingDay',
    title: 'Fasting Day',
    subtitle: 'Clear fluids',
    icon: '🥣',
    tag: 'No meals',
    refTir: 100,
    blurb: 'A day of clear fluids before a procedure. Nothing to bolus for, and the basal still has to be right.',
    startMin: 6 * 60 + 30,
    duration: 1440,
    rapid: 'aspart',
    basalMode: 'pump',
    profile: { weight: 66, isf: 52, icr: 13, basalRate: 0.68, startGlucose: 104, egpBaseline: 0.5 },
    goals: [
      'Keep the line flat with no meals to cover',
      'Lower the basal before a long fast, not during a low',
      'Recognise that "nothing to eat" is not "nothing to manage"',
    ],
    intro: 'It is 06:30. A procedure tomorrow means clear fluids only today: water, tea, juice, clear soup. There is no meal to bolus for, which makes this the one day where the basal rate is the whole story. The line will drift down if the basal is left alone.',
    events: [
      {
        at: 90, kind: 'meal', title: 'Clear fluids only',
        text: 'A glass of apple juice and tea. It is the only carbohydrate you will get until tomorrow, and it is not enough to need a full meal dose.',
        hint: 'Sixteen grams of liquid sugar arrives in twenty minutes. A small dose, or none if the line is already drifting down.',
        options: [
          { label: 'Juice and tea', detail: '16 g carbs · liquid', eat: [{ food: 'meyveSuyu' }, { food: 'cay' }] },
          { label: 'Tea only', detail: 'No carbohydrate at all', eat: [{ food: 'cay' }] },
        ],
      },
      {
        at: 300, kind: 'moment', title: 'Two hours later, drifting down',
        text: '10:30. 96 mg/dL and falling slowly. No food is coming, and the basal is still running at the full rate.',
        hint: 'A temporary basal of 80% for two hours matches a day without meals. Lowering it now is easier than catching the low later.',
        options: [
          { label: 'Temporary basal 80% for two hours', detail: 'Matches the missing meals', tempBasal: { percent: 80, dur: 120 } },
          { label: 'Keep the full rate', detail: 'The drift continues', skip: true },
        ],
      },
      {
        at: 420, kind: 'meal', title: 'Clear soup at midday',
        text: 'Lentil soup, strained. About twenty grams of carbohydrate, and the first warm thing all day.',
        options: [
          { label: 'A bowl of clear soup', detail: '20 g carbs · low GI', eat: [{ food: 'mercimek' }] },
          { label: 'Water and tea', detail: 'Nothing to count', eat: [{ food: 'cay' }] },
        ],
      },
      {
        at: 600, kind: 'moment', title: 'The afternoon dip',
        text: '16:00. 78 mg/dL and still slipping. You have walked to the pharmacy and back, which counts as activity on a day with no carbs.',
        hint: 'Treat first, then lower the basal. Turning the pump down while glucose is 78 is not a treatment.',
        options: [
          { label: 'Twelve grams of glucose, then 60% for ninety minutes', detail: 'Treat, then prevent', tempBasal: { percent: 60, dur: 90 } },
          { label: 'Nothing, it will settle', detail: 'It usually does not', skip: true },
        ],
      },
      {
        at: 780, kind: 'meal', title: 'More fluids',
        text: '19:00. Another glass of juice. The procedure is at eight tomorrow morning and nothing else is allowed.',
        options: [
          { label: 'Juice', detail: '16 g carbs', eat: [{ food: 'meyveSuyu' }] },
          { label: 'Water', detail: 'No carbohydrate', eat: [{ food: 'cay' }] },
        ],
      },
      {
        at: 900, kind: 'moment', title: 'Evening, 88 and steady',
        text: '21:00. 88 mg/dL, flat for an hour. The lower basal is holding the line exactly where it should be.',
        options: [
          { label: 'Keep the reduced rate overnight', detail: 'The fast continues until morning', tempBasal: { percent: 70, dur: 300 } },
          { label: 'Back to the usual rate', detail: 'A full night without food', skip: true },
        ],
      },
      {
        at: 1080, kind: 'moment', title: 'Before bed, 96',
        text: '00:00. 96 mg/dL and flat. No dinner, no bolus, no reason for the line to move — as long as the basal is right.',
        hint: 'A flat night on a fasting day is the proof that the basal rate, not the boluses, is doing the work.',
        options: [
          { label: 'Alarm at 03:00, then the procedure', detail: 'The last check before tomorrow', skip: true },
          { label: 'Sleep until the alarm clock', detail: 'No overnight check', skip: true },
        ],
      },
    ],
  },

  /* ---------------- mistake lab: four short drills ---------------- */

  {
    id: 'microStacking',
    title: 'The Second Correction',
    subtitle: 'Drill · 4 h',
    icon: '🎯',
    tag: 'Mistake lab',
    micro: true,
    refTir: 100,
    blurb: 'A stubborn high at 13:00 and a correction that is still working. The next decision is the whole lesson.',
    startMin: 13 * 60,
    duration: 240,
    rapid: 'aspart',
    basalMode: 'pump',
    profile: { weight: 72, isf: 46, icr: 11, basalRate: 0.76, startGlucose: 146, egpBaseline: 0.55 },
    goals: ['See what insulin on board means for a second correction'],
    intro: '13:00. Lunch was two hours ago and glucose is 232 mg/dL. You already corrected once at 12:10. Four hours of this afternoon are yours to manage.',
    events: [
      {
        at: 15, kind: 'moment', title: 'Still 232. Dose again?',
        text: 'The number has not moved for forty minutes. It is tempting to give another correction and be done with it.',
        hint: 'Open the bolus panel and read IOB first. Insulin that is still working will keep working whether or not you believe it.',
        options: [
          { label: 'Check IOB before anything', detail: 'Nothing yet — read the panel', skip: true },
          { label: 'Give another full correction', detail: 'Two corrections overlapping', skip: true },
        ],
      },
      {
        at: 90, kind: 'meal', title: 'An apple arrives',
        text: '15:30. A colleague puts an apple on your desk. Glucose is finally turning.',
        options: [
          { label: 'Eat the apple', detail: '20 g carbs · counted', eat: [{ food: 'elma' }] },
          { label: 'Save it for later', detail: 'Nothing to count', skip: true },
        ],
      },
      {
        at: 180, kind: 'moment', title: 'The drop',
        text: '16:00. 96 mg/dL and falling at two points a minute. That is the correction you gave at 12:10, still arriving.',
        hint: 'Fifteen grams now, recheck in fifteen minutes. Waiting for a number you do not like is how 96 becomes 54.',
        options: [
          { label: 'Treat now and recheck', detail: 'Twelve grams of glucose', eat: [{ food: 'glukozTablet' }] },
          { label: 'Wait for the next alarm', detail: 'The fall continues', skip: true },
        ],
      },
    ],
  },

  {
    id: 'microLateBolus',
    title: 'After the Fork',
    subtitle: 'Drill · 4 h',
    icon: '🍽️',
    tag: 'Mistake lab',
    micro: true,
    refTir: 100,
    blurb: 'Breakfast is on the table and the bolus has not happened. Timing is the only variable.',
    startMin: 8 * 60,
    duration: 240,
    rapid: 'aspart',
    basalMode: 'pump',
    profile: { weight: 68, isf: 48, icr: 12, basalRate: 0.7, startGlucose: 108, egpBaseline: 0.52 },
    goals: ['Match the insulin peak to the carb peak'],
    intro: '08:00. A bagel and cheese are in front of you, glucose is 108 and flat. The next four hours will be decided by the order of two events, not by their size.',
    events: [
      {
        at: 20, kind: 'meal', title: 'Breakfast, now',
        text: 'The bagel is warm and you are hungry. The bolus pen is still in the bag.',
        hint: 'Bolus first, then wait ten to fifteen minutes. A bagel peaks in about forty-five minutes; aspart peaks near seventy.',
        options: [
          { label: 'Bagel and cheese', detail: '48 g carbs · GI 72', eat: [{ food: 'simit' }, { food: 'kahvaltiTabagi' }] },
          { label: 'Toast and cheese', detail: '28 g carbs', eat: [{ food: 'tamBugday', n: 2 }, { food: 'kahvaltiTabagi' }] },
        ],
      },
      {
        at: 75, kind: 'moment', title: 'The peak',
        text: '09:15. 205 mg/dL and climbing. The carbohydrate is arriving faster than the insulin.',
        options: [
          { label: 'Wait for the insulin to catch up', detail: 'It is already on board', skip: true },
          { label: 'Correct on top of the meal dose', detail: 'Stacks two doses', skip: true },
        ],
      },
      {
        at: 165, kind: 'moment', title: 'Two hours in',
        text: '10:45. The line has turned. What goes up quickly on a high-GI meal also comes down quickly.',
        hint: 'Look at the slope before the number. Falling at two points a minute at 140 means a low is close.',
        options: [
          { label: 'Recheck before doing anything', detail: 'The slope decides', skip: true },
          { label: 'Add a correction because it is still high', detail: 'Chasing a falling line', skip: true },
        ],
      },
    ],
  },

  {
    id: 'microWalk',
    title: 'The Walk Without a Snack',
    subtitle: 'Drill · 4 h',
    icon: '🚶',
    tag: 'Mistake lab',
    micro: true,
    refTir: 92,
    blurb: 'A forty-minute walk with insulin on board and no plan for it.',
    startMin: 10 * 60,
    duration: 240,
    rapid: 'fiasp',
    basalMode: 'pump',
    profile: { weight: 70, isf: 50, icr: 12, basalRate: 0.72, startGlucose: 142, egpBaseline: 0.54 },
    goals: ['Use a temporary basal before activity, not a rescue after it'],
    intro: '10:00. Glucose is 142 and you have a walk to the post office, forty minutes each way. Breakfast insulin is still working. The next four hours are about what you do before you leave.',
    events: [
      {
        at: 20, kind: 'moment', title: 'Before you leave',
        text: '10:20. 142 mg/dL, insulin on board from breakfast, and a walk ahead.',
        hint: 'Muscle uses insulin more efficiently during activity. A temporary basal of 70% for the walk is the alternative to eating first.',
        options: [
          { label: 'Temporary basal 70% for an hour', detail: 'Plan the activity', tempBasal: { percent: 70, dur: 60 } },
          { label: 'Set off as you are', detail: 'No change', skip: true },
        ],
      },
      {
        at: 110, kind: 'moment', title: 'Halfway back',
        text: '11:50. 89 mg/dL and falling at one point a minute. You are twenty minutes from home.',
        options: [
          { label: 'Twelve grams now', detail: 'Finish the walk safely', eat: [{ food: 'glukozTablet' }] },
          { label: 'Walk faster and eat at home', detail: 'The walk is the treatment', skip: true },
        ],
      },
      {
        at: 190, kind: 'meal', title: 'Lunch, eventually',
        text: '13:10. Back home, glucose settling. Lunch is on the table.',
        options: [
          { label: 'Lentil soup and bread', detail: '46 g carbs', eat: [{ food: 'mercimek' }, { food: 'tamBugday', n: 2 }] },
          { label: 'Chicken salad', detail: '6 g carbs', eat: [{ food: 'tavukSalata' }] },
        ],
      },
    ],
  },

  {
    id: 'microNight',
    title: 'The 03:00 Decision',
    subtitle: 'Drill · 5 h',
    icon: '🌙',
    tag: 'Mistake lab',
    micro: true,
    refTir: 100,
    blurb: 'A quiet alarm at three in the morning, a falling number, and a decision that is easier awake than at seven.',
    startMin: 3 * 60,
    duration: 300,
    rapid: 'aspart',
    basalMode: 'pump',
    profile: { weight: 74, isf: 47, icr: 11, basalRate: 0.78, startGlucose: 76, egpBaseline: 0.56 },
    goals: ['Treat a night low early, and leave something behind for the morning'],
    startEffects: [{ type: 'egp', value: -0.15, dur: 90, label: 'Overnight dip' }],
    intro: '03:00. The alarm you set goes off: 92 mg/dL and falling. The house is quiet, and the temptation is to deal with it in the morning.',
    events: [
      {
        at: 15, kind: 'moment', title: 'Awake, and falling',
        text: '03:15. 86 mg/dL, falling slowly. The pump is running its usual rate.',
        hint: 'Fifteen grams of fast carbohydrate now, and a recheck. A low that is still falling at 03:15 is a low at 05:00 too.',
        options: [
          { label: 'Twelve grams and a recheck in fifteen minutes', detail: 'Treat it awake', eat: [{ food: 'glukozTablet' }] },
          { label: 'Set a later alarm and go back to sleep', detail: 'The fall continues', skip: true },
        ],
      },
      {
        at: 90, kind: 'moment', title: 'The recheck',
        text: '04:30. 118 mg/dL and rising gently. The glucose worked. Now the question is the rest of the night.',
        options: [
          { label: 'Temporary basal 85% until morning', detail: 'Leaves a margin', tempBasal: { percent: 85, dur: 210 } },
          { label: 'Back to the usual rate', detail: 'No margin for the dawn', skip: true },
        ],
      },
      {
        at: 210, kind: 'meal', title: 'Morning',
        text: '06:30. The alarm clock, not the CGM. Glucose is 104 and steady, and breakfast is next.',
        options: [
          { label: 'Breakfast, counted and dosed', detail: 'The day starts properly', eat: [{ food: 'yogurt' }, { food: 'muz' }] },
          { label: 'Skip breakfast', detail: 'No carbs to count', eat: [{ food: 'cay' }] },
        ],
      },
    ],
  },
  {
    id: 'microHypo',
    title: 'The Low Before Lunch',
    subtitle: 'Drill · 4 h',
    icon: '🔻',
    tag: 'Mistake lab',
    micro: true,
    refTir: 100,
    blurb: 'A low before lunch: treat it, recheck it, and do not dose for it.',
    startMin: 12 * 60,
    duration: 240,
    rapid: 'aspart',
    basalMode: 'pump',
    profile: { weight: 68, isf: 50, icr: 12, basalRate: 0.7, startGlucose: 72, egpBaseline: 0.5 },
    startEffects: [{ type: 'egp', value: -0.12, dur: 90, label: 'Insulin still active' }],
    goals: [
      'Treat a low with fast carbohydrate, not insulin',
      'Recheck before treating again',
      'Eat lunch after the low is over, not into it',
    ],
    intro: '12:00. Glucose is 72 and the arrow is down, with breakfast insulin still working. Lunch is two hours away. The next four hours are about the next fifteen minutes.',
    events: [
      {
        at: 10, kind: 'moment', title: '72, and falling',
        text: 'The arrow has been down for twenty minutes. You feel it in your hands before the number confirms it.',
        hint: 'Fifteen grams of fast carbohydrate is the first move. Insulin for a low is the mistake this drill exists to catch.',
        options: [
          { label: 'Fifteen grams of fast carbohydrate, then recheck', detail: '12 g of tablets plus a little juice', eat: [{ food: 'glukozTablet' }, { food: 'meyveSuyu' }] },
          { label: 'Two units to blunt the rebound', detail: 'Insulin while low', danger: true },
          { label: 'Wait ten minutes and see', detail: 'The fall continues', skip: true },
        ],
      },
      {
        at: 45, kind: 'moment', title: 'The recheck',
        text: 'Forty-five minutes later the number is still under 90 and the arrow is flat.',
        options: [
          { label: 'Another twelve grams — still under 70', detail: 'The 15/15 rule, second round', eat: [{ food: 'glukozTablet' }] },
          { label: 'Nothing more, it is climbing', detail: 'Watch and wait', skip: true },
        ],
      },
      {
        at: 150, kind: 'meal', title: 'Lunch, two hours late',
        text: 'Soup and bread, and an appetite back. The low is over; now the meal has to be counted.',
        options: [
          { label: 'Lentil soup and bread', detail: '46 g carbs · low GI', eat: [{ food: 'mercimek' }, { food: 'tamBugday', n: 2 }] },
          { label: 'Chicken salad', detail: '6 g carbs', eat: [{ food: 'tavukSalata' }] },
        ],
      },
    ],
  },
];
