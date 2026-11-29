/* ============================================================
   data.js — foods, scenarios, events, guide content
   ============================================================ */

import { levelFor } from './difficulty.js';
import { EXTRA_SCENARIOS } from './scenarios-extra.js';

export const FOOD_CATEGORIES = [
  { id: 'main', label: 'Main meal' },
  { id: 'snack', label: 'Snack' },
  { id: 'fast', label: 'Fast carbs / rescue' },
];

export const FOODS = [
  /* --- main meal --- */
  { id: 'simit', name: 'Sesame bagel', emoji: '🥨', cat: 'main', carbs: 48, gi: 72, fat: 9, protein: 9, fiber: 3, note: 'High GI: the peak lands within the hour' },
  { id: 'beyazEkmek', name: 'White bread (1 slice)', emoji: '🍞', cat: 'main', carbs: 15, gi: 75, fat: 1, protein: 3, fiber: 1 },
  { id: 'tamBugday', name: 'Whole-wheat bread (1 slice)', emoji: '🍞', cat: 'main', carbs: 13, gi: 55, fat: 1, protein: 4, fiber: 2 },
  { id: 'pilav', name: 'Rice pilaf (1 serving)', emoji: '🍚', cat: 'main', carbs: 45, gi: 73, fat: 6, protein: 4, fiber: 1 },
  { id: 'bulgur', name: 'Bulgur pilaf (1 serving)', emoji: '🍚', cat: 'main', carbs: 38, gi: 48, fat: 5, protein: 5, fiber: 5, note: 'Fibre spreads the peak' },
  { id: 'makarna', name: 'Pasta (1 serving)', emoji: '🍝', cat: 'main', carbs: 42, gi: 50, fat: 4, protein: 7, fiber: 3 },
  { id: 'patates', name: 'Boiled potatoes', emoji: '🥔', cat: 'main', carbs: 30, gi: 78, fat: 0, protein: 3, fiber: 2, note: 'Surprisingly high GI' },
  { id: 'pizza', name: 'Pizza (2 slices)', emoji: '🍕', cat: 'main', carbs: 58, gi: 60, fat: 26, protein: 22, fiber: 3, note: 'Fat delays it: a late second peak' },
  { id: 'mercimek', name: 'Lentil soup', emoji: '🥣', cat: 'main', carbs: 20, gi: 35, fat: 4, protein: 7, fiber: 6, note: 'Low GI, slow arrival' },
  { id: 'fasulye', name: 'White beans', emoji: '🫘', cat: 'main', carbs: 28, gi: 30, fat: 3, protein: 9, fiber: 9, note: 'Protein and fibre soften the peak' },
  { id: 'tavukSalata', name: 'Chicken & salad', emoji: '🥗', cat: 'main', carbs: 6, gi: 20, fat: 12, protein: 30, fiber: 3, note: 'Almost no carbohydrate' },
  { id: 'kahvaltiTabagi', name: 'Full breakfast plate', emoji: '🍳', cat: 'main', carbs: 10, gi: 30, fat: 18, protein: 22, fiber: 2, note: 'Cheese, eggs, olives' },

  { id: 'kremaliMakarna', name: 'Pasta with cream sauce', emoji: '🍝', cat: 'main', carbs: 70, gi: 50, fat: 32, protein: 14, fiber: 4, note: 'Fat and starch: the food outlasts the dose' },

  /* --- snack --- */
  { id: 'cheesecake', name: 'Cheesecake', emoji: '🍰', cat: 'snack', carbs: 45, gi: 55, fat: 30, protein: 7, fiber: 1, note: 'Dessert fat: a four-hour tail' },
  { id: 'elma', name: 'Apple', emoji: '🍎', cat: 'snack', carbs: 20, gi: 38, fat: 0, protein: 0, fiber: 4 },
  { id: 'muz', name: 'Banana', emoji: '🍌', cat: 'snack', carbs: 27, gi: 55, fat: 0, protein: 1, fiber: 3 },
  { id: 'karpuz', name: 'Watermelon (1 slice)', emoji: '🍉', cat: 'snack', carbs: 22, gi: 76, fat: 0, protein: 1, fiber: 1, note: 'High GI, but little carb per slice' },
  { id: 'yogurt', name: 'Yogurt (200 g)', emoji: '🥛', cat: 'snack', carbs: 8, gi: 35, fat: 6, protein: 10, fiber: 0 },
  { id: 'sut', name: 'Milk (200 ml)', emoji: '🥛', cat: 'snack', carbs: 10, gi: 30, fat: 6, protein: 7, fiber: 0, liquid: true },
  { id: 'kuruyemis', name: 'Mixed nuts (30 g)', emoji: '🥜', cat: 'snack', carbs: 6, gi: 15, fat: 16, protein: 6, fiber: 3 },
  { id: 'cikolata', name: 'Dark chocolate (30 g)', emoji: '🍫', cat: 'snack', carbs: 20, gi: 45, fat: 12, protein: 2, fiber: 3 },
  { id: 'baklava', name: 'Honey pastry (2 pieces)', emoji: '🍮', cat: 'snack', carbs: 42, gi: 60, fat: 18, protein: 4, fiber: 1, note: 'Sugar plus fat: two waves' },
  { id: 'dondurma', name: 'Ice cream (2 scoops)', emoji: '🍦', cat: 'snack', carbs: 24, gi: 60, fat: 10, protein: 3, fiber: 0 },
  { id: 'kola', name: 'Cola (330 ml)', emoji: '🥤', cat: 'snack', carbs: 35, gi: 63, fat: 0, protein: 0, fiber: 0, liquid: true, note: 'Liquid sugar: very fast' },
  { id: 'cay', name: 'Black tea / coffee', emoji: '☕', cat: 'snack', carbs: 0, gi: 0, fat: 0, protein: 0, fiber: 0 },

  /* --- fast carbs --- */
  { id: 'glukozTablet', name: 'Glucose tablets (3)', emoji: '💊', cat: 'fast', carbs: 12, gi: 100, fat: 0, protein: 0, fiber: 0, rescue: true, note: 'First choice for a low' },
  { id: 'meyveSuyu', name: 'Fruit juice (150 ml)', emoji: '🧃', cat: 'fast', carbs: 16, gi: 55, fat: 0, protein: 0, fiber: 0, rescue: true, liquid: true, note: 'Fast, but a little slower' },
  { id: 'kesmeSeker', name: 'Sugar cubes (3)', emoji: '🍬', cat: 'fast', carbs: 12, gi: 100, fat: 0, protein: 0, fiber: 0, rescue: true },
  { id: 'caySekerli', name: 'Sweetened tea', emoji: '🫖', cat: 'fast', carbs: 8, gi: 100, fat: 0, protein: 0, fiber: 0, rescue: true, liquid: true },
  { id: 'bal', name: 'Honey (1 tsp)', emoji: '🍯', cat: 'fast', carbs: 6, gi: 58, fat: 0, protein: 0, fiber: 0, rescue: true },
];

export const FOOD_MAP = Object.fromEntries(FOODS.map((f) => [f.id, f]));

/* ============================================================
   Scenarios
   ============================================================ */

const baseRules = [
  'Keep glucose between 70 and 180 mg/dL.',
  'Never drop into severe hypoglycemia (below 54).',
  'Bolus before you eat — so the insulin peak meets the carb peak.',
];

const SCENARIO_SOURCE = [
  {
    id: 'firstDay',
    title: 'First Day',
    subtitle: 'Guided',
    icon: '🌅',
    refTir: 87,
    tag: 'Guided',
    blurb: 'Three meals, a calm schedule. Watch when insulin peaks and when carbs land.',
    startMin: 6 * 60,
    duration: 1440,
    rapid: 'aspart',
    basalMode: 'pump',
    profile: { weight: 70, isf: 45, icr: 12, basalRate: 0.72, startGlucose: 116, egpBaseline: 0.54 },
    goals: baseRules,
    intro: 'It is 06:00. Your CGM sits at 116 mg/dL. You have a rapid analogue and an insulin pump. Three meals are ahead. For each one, count the carbs first, then try to make the insulin peak meet the carb peak.',
    events: [
      {
        at: 70, kind: 'meal', title: 'Breakfast is ready',
        text: 'There is a sesame bagel, cheese and tea on the counter. You are hungry, and the overnight basal held well — glucose has not moved.',
        hint: 'A bagel is 48 g of carbs at GI 72. Waiting 10–15 minutes after the bolus lets the insulin get ahead of the peak.',
        options: [
          { label: 'Bagel, cheese and tea', detail: '48 g carbs · GI 72 · fast peak', eat: [{ food: 'simit' }, { food: 'kahvaltiTabagi' }] },
          { label: 'Whole-wheat toast and eggs', detail: '28 g carbs · GI 55 · gentler', eat: [{ food: 'tamBugday', n: 2 }, { food: 'kahvaltiTabagi' }] },
          { label: 'Just eggs and tea', detail: '10 g carbs · almost nothing', eat: [{ food: 'kahvaltiTabagi' }] },
        ],
      },
      {
        at: 200, kind: 'moment', title: 'The stairs',
        text: 'The lift is out. You climb four floors and your breathing speeds up. Working muscle uses insulin more efficiently.',
        options: [
          { label: 'Keep climbing', detail: '10 min of light activity · glucose dips a little', effect: { type: 'exercise', value: 0.3, dur: 20, label: 'Stairs' } },
          { label: 'Wait for the lift', detail: 'No activity', skip: true },
        ],
      },
      {
        at: 385, kind: 'meal', title: 'Lunch',
        text: 'At work there is rice pilaf and chicken. Lunch is usually the biggest carb load of the day.',
        hint: '45 g of rice pilaf at GI 73. On its own it arrives fast; the chicken and salad slow it down.',
        options: [
          { label: 'Rice pilaf, chicken, salad', detail: '51 g carbs · GI ~70', eat: [{ food: 'pilav' }, { food: 'tavukSalata' }] },
          { label: 'Bulgur, chicken, salad', detail: '44 g carbs · GI 48 · slower', eat: [{ food: 'bulgur' }, { food: 'tavukSalata' }] },
          { label: 'Chicken and salad only', detail: '6 g carbs', eat: [{ food: 'tavukSalata' }] },
        ],
      },
      {
        at: 400, kind: 'predict', title: 'Two hours from now',
        text: 'Lunch is over. Before the CGM tells you, commit to a forecast: where will glucose be in two hours?',
        hint: 'Rice pilaf peaks around 45 minutes after the first bite; the bolus peaks a little later. Two hours is when the two curves have both finished.',
        options: [
          { label: 'Below 70 — heading low', prediction: 'low' },
          { label: '70–180 — still in range', prediction: 'range' },
          { label: 'Above 180 — the carbs won', prediction: 'high' },
        ],
      },
      {
        at: 570, kind: 'moment', title: 'The pastry table',
        text: 'Someone brought honey pastry to the office. The smell has filled the corridor. You check your CGM.',
        options: [
          { label: 'Have one piece', detail: '21 g carbs · GI 60 · fatty', eat: [{ food: 'baklava', n: 0.5 }] },
          { label: 'Have an apple', detail: '20 g carbs · GI 38 · fibrous', eat: [{ food: 'elma' }] },
          { label: 'Tea only, walk away', detail: '0 g carbs', skip: true },
        ],
      },
      {
        at: 780, kind: 'meal', title: 'Dinner',
        text: 'You are home. Lentil soup, white beans and bread. A late dinner keeps working through the night.',
        hint: 'Lentils and beans are low GI. Bolus too early and you will dip before the food arrives.',
        options: [
          { label: 'Lentil soup, beans, one slice', detail: '48 g carbs · GI ~36 · slow', eat: [{ food: 'mercimek' }, { food: 'fasulye' }, { food: 'beyazEkmek' }] },
          { label: 'Lentil soup and chicken', detail: '26 g carbs · low GI', eat: [{ food: 'mercimek' }, { food: 'tavukSalata' }] },
          { label: 'Soup only', detail: '20 g carbs', eat: [{ food: 'mercimek' }] },
        ],
      },
      {
        at: 1010, kind: 'moment', title: 'Before bed',
        text: 'You brush your teeth and head for bed. One last look at the CGM.',
        hint: 'Nobody is watching the line overnight. Going to bed below 100 raises the risk of a night low.',
        options: [
          { label: 'Take 10 g of carbs, then sleep', detail: 'Milk and nuts', eat: [{ food: 'sut' }, { food: 'kuruyemis' }] },
          { label: 'Nothing, just sleep', detail: 'Let the night run as it is', skip: true },
        ],
      },
    ],
  },

  {
    id: 'lateDinner',
    title: 'Late Dinner',
    subtitle: 'Timing',
    icon: '🌙',
    refTir: 92,
    tag: 'Timing',
    blurb: 'A table at 21:30. Fat slows the food, insulin runs out early, and the night is long.',
    startMin: 16 * 60,
    duration: 1440,
    rapid: 'lispro',
    basalMode: 'pump',
    profile: { weight: 78, isf: 40, icr: 10, basalRate: 0.8, startGlucose: 144, egpBaseline: 0.56 },
    goals: [...baseRules, 'Stay between 90 and 150 mg/dL from 02:00 to 06:00.'],
    intro: 'It is 16:00 and you have just left work. Friends are meeting for dinner, but nobody arrives before 21:30. A long evening is ahead: late, fatty, carb-heavy food.',
    events: [
      {
        at: 45, kind: 'moment', title: 'Traffic',
        text: 'The bridge is jammed. You have been in the same spot for forty minutes, bored and a little angry.',
        hint: 'Stress raises cortisol and the liver releases more glucose. This is a rise with no food involved.',
        options: [
          { label: 'Stay calm, put music on', detail: 'Small stress response', effect: { type: 'egp', value: 0.22, dur: 90, label: 'Traffic stress' } },
          { label: 'Get angry, lean on the horn', detail: 'Stronger stress response', effect: { type: 'egp', value: 0.45, dur: 120, label: 'Heavy stress' } },
        ],
      },
      {
        at: 95, kind: 'meal', title: 'Appetizer',
        text: 'You made it, but the table is not ready until 21:30. You order something to hold off the hunger.',
        options: [
          { label: 'A bowl of mixed nuts', detail: '6 g carbs · fat and protein', eat: [{ food: 'kuruyemis' }] },
          { label: 'Cola and the bread basket', detail: '50 g carbs · liquid sugar first', eat: [{ food: 'kola' }, { food: 'beyazEkmek' }] },
          { label: 'Just water', detail: '0 g carbs', skip: true },
        ],
      },
      {
        at: 330, kind: 'meal', title: 'The table is set: 21:30',
        text: 'Pizza straight from the oven, fries on the side, dessert waiting. It is late, and tomorrow starts early.',
        hint: 'Pizza is 58 g of carbs and 26 g of fat. Fat slows gastric emptying: the peak comes two to three hours later, when your insulin may already be gone.',
        options: [
          { label: 'Two slices and fries', detail: '88 g carbs · GI 60 · very fatty', eat: [{ food: 'pizza' }, { food: 'patates' }] },
          { label: 'Two slices of pizza', detail: '58 g carbs · fatty', eat: [{ food: 'pizza' }] },
          { label: 'Grilled chicken, salad, one slice', detail: '21 g carbs · low GI', eat: [{ food: 'tavukSalata' }, { food: 'beyazEkmek' }] },
        ],
      },
      {
        at: 420, kind: 'moment', title: 'The dessert menu',
        text: 'The waiter brings the dessert menu. Honey pastry and ice cream. It is 23:00.',
        options: [
          { label: 'Honey pastry (2 pieces)', detail: '42 g carbs · GI 60 · fatty', eat: [{ food: 'baklava' }] },
          { label: 'Ice cream', detail: '24 g carbs · GI 60', eat: [{ food: 'dondurma' }] },
          { label: 'Coffee, no dessert', detail: '0 g carbs', skip: true },
        ],
      },
      {
        at: 560, kind: 'moment', title: 'Midnight',
        text: 'You are home. It is 01:20. You are tired, but curious about what the line is doing.',
        hint: 'A fatty meal can rise again three to four hours later. A night check is what catches it.',
        options: [
          { label: 'Check the CGM and decide', detail: 'See the level, then choose', skip: true },
          { label: 'Sleep, deal with it in the morning', detail: 'Accept the risk', skip: true },
        ],
      },
      {
        at: 760, kind: 'moment', title: 'Woken at night',
        text: 'It is 04:40. Your mouth is dry and your heart is racing. The CGM reads 62 and falling.',
        hint: 'A night low is dangerous because you may not notice it. Take 15 g of fast carbs, wait 15 minutes, then check again.',
        options: [
          { label: 'Take glucose tablets (12 g)', detail: 'Fast carbs · works in 15 min', eat: [{ food: 'glukozTablet' }] },
          { label: 'Drink fruit juice', detail: '16 g carbs', eat: [{ food: 'meyveSuyu' }] },
          { label: 'Drink water and go back to sleep', detail: 'Does not treat the low', skip: true, danger: true },
        ],
      },
    ],
  },

  {
    id: 'workdayStress',
    title: 'Workday Stress',
    subtitle: 'Cortisol',
    icon: '💼',
    refTir: 92,
    tag: 'Stress',
    blurb: 'A deck, a meeting, traffic. Some highs have nothing to do with what you ate.',
    startMin: 6 * 60 + 30,
    duration: 1440,
    rapid: 'aspart',
    basalMode: 'pump',
    profile: { weight: 82, isf: 38, icr: 9.5, basalRate: 0.9, startGlucose: 121, egpBaseline: 0.55 },
    goals: [...baseRules, 'Recover from the midday presentation without going above 250.'],
    intro: 'Today is the big presentation. Breakfast happens standing up, lunch is a business meeting, and the drive home is traffic. You will see the effect of stress clearly: some of the rises will have nothing to do with food.',
    events: [
      {
        at: 30, kind: 'meal', title: 'Breakfast on the go',
        text: 'You have five minutes before leaving. There is a bagel and yogurt in the fridge.',
        options: [
          { label: 'Bagel and yogurt', detail: '56 g carbs · fast', eat: [{ food: 'simit' }, { food: 'yogurt' }] },
          { label: 'Yogurt and nuts', detail: '14 g carbs · slow', eat: [{ food: 'yogurt' }, { food: 'kuruyemis' }] },
          { label: 'Nothing', detail: '0 g carbs · you skip it', skip: true },
        ],
      },
      {
        at: 130, kind: 'moment', title: 'Nerves before the meeting',
        text: 'The presentation is in twenty minutes. Your hands are damp and your stomach is tight. Glucose climbed 38 mg/dL in the last half hour — and you have not eaten anything.',
        hint: 'This is a stress rise. With no carbs on board, a correction should be small; otherwise you will be low in the middle of the talk.',
        options: [
          { label: 'Breathe, take a five-minute walk', detail: 'Lower the stress, lower the liver output', effect: { type: 'egp', value: -0.15, dur: 40, label: 'Calming down' } },
          { label: 'Coffee and carry on', detail: 'Caffeine plus stress: it keeps rising', effect: { type: 'egp', value: 0.4, dur: 130, label: 'Caffeine & stress' } },
        ],
      },
      {
        at: 300, kind: 'meal', title: 'Business lunch',
        text: 'Lunch with a client. Bread basket, rice, dessert. You have to pay attention to what you eat while you talk.',
        options: [
          { label: 'Rice, meat, salad', detail: '51 g carbs', eat: [{ food: 'pilav' }, { food: 'tavukSalata' }] },
          { label: 'Meat, salad, one slice of bread', detail: '21 g carbs · easier', eat: [{ food: 'tavukSalata' }, { food: 'beyazEkmek' }] },
          { label: 'Soup and salad', detail: '26 g carbs', eat: [{ food: 'mercimek' }, { food: 'tavukSalata' }] },
        ],
      },
      {
        at: 470, kind: 'moment', title: 'On stage',
        text: 'You are on stage. The room is full. Your heart is at 110. The talk lasts thirty minutes, then there are questions.',
        hint: 'Heavy stress can keep glucose high for hours. But being low on stage is far worse — an aggressive correction here is a gamble.',
        options: [
          { label: 'Focus on the talk, deal with it after', detail: 'Stress effect lasts two and a half hours', effect: { type: 'egp', value: 0.48, dur: 150, label: 'Presentation stress' } },
          { label: 'Take a quick correction first', detail: 'Accept the stress, but think about the glucose', effect: { type: 'egp', value: 0.48, dur: 150, label: 'Presentation stress' } },
        ],
      },
      {
        at: 700, kind: 'moment', title: 'The drive home',
        text: 'Traffic again. The same bridge, the second time today. Glucose is still running high.',
        options: [
          { label: 'Music and patience', detail: 'Stress continues', effect: { type: 'egp', value: 0.38, dur: 120, label: 'Traffic' } },
          { label: 'Park the car and walk 15 minutes', detail: 'Activity lowers glucose', effect: { type: 'exercise', value: 0.4, dur: 30, label: 'Walk' } },
        ],
      },
      {
        at: 840, kind: 'meal', title: 'Dinner',
        text: 'Finally home. It was a long day and you want a reward.',
        options: [
          { label: 'Pasta and salad', detail: '48 g carbs · GI 50', eat: [{ food: 'makarna' }, { food: 'tavukSalata' }] },
          { label: 'Chicken and bulgur', detail: '44 g carbs · GI 48', eat: [{ food: 'bulgur' }, { food: 'tavukSalata' }] },
          { label: 'Soup and salad', detail: '26 g carbs', eat: [{ food: 'mercimek' }, { food: 'tavukSalata' }] },
        ],
      },
    ],
  },

  {
    id: 'sickDay',
    title: 'Sick Day',
    subtitle: 'Infection',
    icon: '🤒',
    refTir: 58,
    tag: 'Infection',
    blurb: 'Fever 38.9, no appetite. Infection raises insulin resistance — stopping basal is the classic mistake.',
    startMin: 6 * 60,
    duration: 1440,
    rapid: 'aspart',
    basalMode: 'injection',
    profile: { weight: 65, isf: 50, icr: 13, basalRate: 0.62, startGlucose: 168, egpBaseline: 0.52 },
    startEffects: [
      { type: 'sens', value: 0.8, dur: 1500, label: 'Infection resistance' },
      { type: 'egp', value: 0.06, dur: 1500, label: 'Fever' },
    ],
    goals: ['Do not stop basal insulin.', 'Keep glucose between 70 and 180 mg/dL.', 'Keep drinking: dehydration pushes glucose up further.'],
    intro: 'You were cold all night and woke up with a sore throat. Temperature 38.4. The long-acting insulin you took last night is still working. Today you will not want to eat — and your body will want more insulin, not less. This is the day people get it most wrong.',
    events: [
      {
        at: 40, kind: 'moment', title: 'Taking your temperature',
        protocol: { label: 'Fluids and rest', best: 0 },
        text: 'The thermometer reads 38.6. Your throat is swollen and your head aches. The CGM is 168 and rising — you have not eaten since last night.',
        hint: 'Infection releases cortisol and adrenaline: the liver makes more glucose and muscle uses less insulin. Even without eating, insulin needs go up.',
        options: [
          { label: 'Drink water and rest', detail: 'Fluids and rest', skip: true },
          { label: 'Take a painkiller', detail: 'Bring the fever down, rest', skip: true },
        ],
      },
      {
        at: 110, kind: 'meal', title: 'You do not want breakfast',
        text: 'Your stomach is turning. You still need to eat something and take your medication.',
        hint: 'On a sick day, less food does not mean less basal insulin. If glucose falls you need carbs; if it rises you need insulin.',
        options: [
          { label: 'Lentil soup and yogurt', detail: '28 g carbs · gentle', eat: [{ food: 'mercimek' }, { food: 'yogurt' }] },
          { label: 'Just fruit juice', detail: '16 g carbs · fast', eat: [{ food: 'meyveSuyu' }] },
          { label: 'I cannot eat anything', detail: '0 g carbs', skip: true },
        ],
      },
      {
        at: 300, kind: 'moment', title: 'The fever climbs',
        protocol: { label: 'Cool down and keep drinking', best: 0 },
        text: 'Temperature is 38.9 now. You are shivering. The CGM rose another 40 mg/dL in two hours.',
        hint: 'Resistance is now serious. The same dose is no longer enough — but stopping basal would make glucose far worse.',
        options: [
          { label: 'Fluids and cool down', detail: 'Supportive care', effect: { type: 'egp', value: -0.12, dur: 60, label: 'Cooling down' } },
          { label: 'Wrap up and sleep', detail: 'Fever and resistance continue', effect: { type: 'egp', value: 0.2, dur: 120, label: 'Fever' } },
        ],
      },
      {
        at: 460, kind: 'moment', title: 'Nausea',
        protocol: { label: 'Small sips, keep going', best: 0 },
        text: 'Even water turns your stomach. The CGM is past 240. Small sips and a little carbohydrate may help.',
        options: [
          { label: 'Small sips of water and a cracker', detail: '6 g carbs', eat: [{ food: 'caySekerli' }] },
          { label: 'Lie down and wait it out', detail: 'Dehydration risk', effect: { type: 'egp', value: 0.15, dur: 90, label: 'Dehydration' } },
        ],
      },
      {
        at: 640, kind: 'meal', title: 'Evening: a little appetite',
        text: 'The fever dropped to 37.8. For the first time you actually feel hungry.',
        options: [
          { label: 'Chicken soup and bread', detail: '35 g carbs', eat: [{ food: 'mercimek' }, { food: 'beyazEkmek' }] },
          { label: 'Yogurt and banana', detail: '35 g carbs · gentle', eat: [{ food: 'yogurt' }, { food: 'muz' }] },
          { label: 'Liquids only', detail: '0 g carbs', skip: true },
        ],
      },
      {
        at: 900, kind: 'moment', title: 'Night check',
        protocol: { label: 'Night check', best: 0 },
        text: 'You wake at midnight. The fever is back and your mouth is dry. Glucose before bed was 190.',
        hint: 'Night checks matter on a sick day. Both high glucose and night lows become more likely.',
        options: [
          { label: 'Drink water and check glucose', detail: 'The safe choice', skip: true },
          { label: 'Go back to sleep', detail: 'No checks until morning', skip: true },
        ],
      },
    ],
  },

  {
    id: 'trainingDay',
    title: 'Training Day',
    subtitle: 'Exercise',
    icon: '🏃',
    refTir: 98,
    tag: 'Sport',
    blurb: 'Two sessions and a dinner. Exercise drops glucose, and insulin makes it drop harder.',
    startMin: 6 * 60,
    duration: 1440,
    rapid: 'fiasp',
    basalMode: 'pump',
    profile: { weight: 75, isf: 48, icr: 13, basalRate: 0.7, startGlucose: 114, egpBaseline: 0.5 },
    // training makes insulin work harder for the rest of the day, which is the
    // whole difficulty of the day: a dose that was right yesterday is too much now
    startEffects: [{ type: 'sens', value: 1.25, dur: 1440, label: 'Post-training sensitivity' }],
    goals: [...baseRules, 'Do not go below 70 during or after training.'],
    intro: 'Two sessions today: a run in the morning, weights in the evening. Exercise lowers glucose — but with insulin on board it drops much faster and much further. Muscle can take up glucose without insulin at all, and it will.',
    events: [
      {
        at: 30, kind: 'meal', title: 'Before training',
        text: 'You should eat lightly about ninety minutes before the run. Too much and you will feel it; too little and you will go low.',
        hint: 'A slow carb with some protein is a steadier start than fast sugar. Reducing the bolus is another option.',
        options: [
          { label: 'Banana and yogurt', detail: '35 g carbs · medium GI', eat: [{ food: 'muz' }, { food: 'yogurt' }] },
          { label: 'Whole-wheat toast and cheese', detail: '26 g carbs · slow', eat: [{ food: 'tamBugday', n: 2 }, { food: 'kahvaltiTabagi' }] },
          { label: 'Coffee only', detail: '0 g carbs · risky', skip: true },
        ],
      },
      {
        at: 120, kind: 'moment', title: 'Morning run',
        text: 'Forty minutes in the park. The air is cool and your heart rate climbs slowly.',
        hint: 'Moderate exercise lowers glucose. Hard intervals can push it up first through adrenaline, then drop it hard.',
        options: [
          { label: 'Easy 40-minute run', detail: 'Moderate · steady fall', effect: { type: 'exercise', value: 0.55, dur: 45, label: 'Run' } },
          { label: 'Intervals', detail: 'Up first, then a sharp drop', effect: { type: 'exercise', value: 0.85, dur: 40, label: 'Intervals' }, effect2: { type: 'egp', value: 0.35, dur: 25, label: 'Adrenaline' } },
          { label: 'Not running today', detail: 'No activity', skip: true },
        ],
      },
      {
        at: 150, kind: 'predict', title: 'After the run',
        text: 'You are lacing up. In two hours, where do you expect the line to be?',
        hint: 'Exercise makes insulin work harder for hours afterwards, not only while you move.',
        options: [
          { label: 'Below 70 — the run plus insulin', prediction: 'low' },
          { label: '70–180 — steady', prediction: 'range' },
          { label: 'Above 180 — breakfast wins', prediction: 'high' },
        ],
      },
      {
        at: 380, kind: 'meal', title: 'Lunch',
        text: 'Out of the shower and hungry. Muscle glycogen is low; lunch matters for recovery.',
        options: [
          { label: 'Pasta and chicken', detail: '48 g carbs · protein', eat: [{ food: 'makarna' }, { food: 'tavukSalata' }] },
          { label: 'Rice and beans', detail: '73 g carbs · high', eat: [{ food: 'pilav' }, { food: 'fasulye' }] },
          { label: 'Salad and chicken', detail: '6 g carbs', eat: [{ food: 'tavukSalata' }] },
        ],
      },
      {
        at: 690, kind: 'moment', title: 'Evening session',
        text: 'It is 17:30 at the gym. Weights today. Insulin from lunch is low but not gone.',
        hint: 'Resistance training can raise glucose briefly, but for the next 24 hours muscle takes up more glucose. Night low risk goes up.',
        options: [
          { label: 'Weights, 45 minutes', detail: 'Moderate to high', effect: { type: 'exercise', value: 0.5, dur: 50, label: 'Weights' } },
          { label: 'Light cardio, 30 minutes', detail: 'Low intensity', effect: { type: 'exercise', value: 0.3, dur: 32, label: 'Cardio' } },
          { label: 'Rest day after all', detail: 'No activity', skip: true },
        ],
      },
      {
        at: 840, kind: 'meal', title: 'Dinner',
        text: 'The most important meal after training. Muscle wants glycogen.',
        options: [
          { label: 'Pizza (2 slices) and a shake', detail: '58 g carbs · fatty', eat: [{ food: 'pizza' }, { food: 'sut' }] },
          { label: 'Rice and beans', detail: '73 g carbs · high', eat: [{ food: 'pilav' }, { food: 'fasulye' }] },
          { label: 'Bulgur, chicken, yogurt', detail: '46 g carbs · balanced', eat: [{ food: 'bulgur' }, { food: 'tavukSalata' }, { food: 'yogurt' }] },
        ],
      },
      {
        at: 1010, kind: 'moment', title: 'Before bed',
        text: 'Your muscles ache. Two sessions today. Overnight, muscle keeps pulling glucose out of the blood.',
        hint: 'Insulin sensitivity stays elevated for 12–24 hours after exercise. A protein and slow-carb snack before bed is cheap insurance.',
        options: [
          { label: 'Milk and nuts', detail: '16 g carbs · slow', eat: [{ food: 'sut' }, { food: 'kuruyemis' }] },
          { label: 'Cut the basal by 20%', detail: 'Less insulin overnight', tempBasal: { percent: 80, dur: 240 } },
          { label: 'Do nothing', detail: 'Accept the night risk', skip: true },
        ],
      },
    ],
  },

  {
    id: 'restaurantNight',
    title: 'Restaurant Night',
    subtitle: 'Fat + carbs',
    icon: '🍕',
    refTir: 92,
    tag: 'Pizza effect',
    blurb: 'Pizza, dessert, a long table. Fat delays the carbs; one bolus rarely covers it.',
    carbsHidden: true,
    startMin: 17 * 60,
    duration: 1440,
    rapid: 'lispro',
    basalMode: 'pump',
    profile: { weight: 80, isf: 42, icr: 11, basalRate: 0.8, startGlucose: 135, egpBaseline: 0.55 },
    goals: [...baseRules, 'Do not be above 250 four hours after the meal.'],
    intro: 'It is 17:00. A birthday dinner: a crowded table, pizza, dessert, maybe a glass of something. A long night. This scenario shows why a single bolus often fails.',
    events: [
      {
        at: 40, kind: 'moment', title: 'Getting ready',
        text: 'You are getting dressed at home. Glucose is 135, slightly high. You will not eat until later.',
        options: [
          { label: 'Consider a small correction', detail: 'Do not rush at 135 — check the trend', skip: true },
          { label: 'Do nothing', detail: 'Wait', skip: true },
        ],
      },
      {
        at: 150, kind: 'meal', title: 'The table: pizza and friends',
        text: 'It is 19:30. Two large pizzas, fries and a lot of small plates.',
        hint: 'Pizza is 58 g of carbs plus 26 g of fat. Fat slows gastric emptying: part of the carb arrives three to four hours later.',
        options: [
          { label: 'Two pizzas for the table', detail: '116 g carbs · very fatty', eat: [{ food: 'pizza', n: 2 }] },
          { label: 'Two slices, fries and salad', detail: '92 g carbs · very fatty', eat: [{ food: 'pizza' }, { food: 'patates' }, { food: 'tavukSalata' }] },
          { label: 'Pizza, fries and cheesecake', detail: '133 g carbs · the long night', eat: [{ food: 'pizza' }, { food: 'patates' }, { food: 'cheesecake' }] },
        ],
      },
      {
        at: 210, kind: 'moment', title: 'Drinks',
        text: 'Drinks arrive: cola, a yogurt drink and a glass of wine.',
        options: [
          { label: 'Cola', detail: '35 g carbs · very fast', eat: [{ food: 'kola' }] },
          { label: 'A glass of wine', detail: 'Liver output down for ~5 h', effect: { type: 'egp', value: -0.14, dur: 300, label: 'Wine' } },
          { label: 'Water', detail: '0 g carbs', skip: true },
        ],
      },
      {
        at: 300, kind: 'moment', title: 'Birthday cake',
        text: 'The lights dim and the cake arrives. Everyone looks at you. A slice is handed over.',
        options: [
          { label: 'Have a slice of cheesecake', detail: '45 g carbs · 30 g fat', eat: [{ food: 'cheesecake' }] },
          { label: 'Half a slice of cake', detail: '21 g carbs', eat: [{ food: 'baklava', n: 0.5 }] },
          { label: 'Thank them and pass', detail: '0 g carbs', skip: true },
        ],
      },
      {
        at: 420, kind: 'moment', title: 'The second wave',
        text: 'It is midnight. The meal ended four and a half hours ago, but glucose is still climbing. The fat is releasing the rest of the carbs now.',
        hint: 'This is the pizza effect: a fatty meal produces a second peak. The usual fix is a split bolus or a temporary higher basal.',
        options: [
          { label: 'Take a small correction', detail: 'Stop the remaining rise', skip: true },
          { label: 'Wait for it to come down', detail: 'The rise may continue', skip: true },
        ],
      },
      {
        at: 560, kind: 'moment', title: 'Night check',
        text: 'It is 02:20. You wake up with a dry mouth. The CGM reads 245 and is flat.',
        options: [
          { label: 'Correct and drink water', detail: 'Treat the high', skip: true },
          { label: 'Go back to sleep', detail: 'It may stay high until morning', skip: true },
        ],
      },
    ],
  },

  {
    id: 'dawn',
    title: 'Dawn',
    subtitle: 'Hormones',
    icon: '🌄',
    refTir: 81,
    tag: 'Hormones',
    blurb: 'You wake at 05:00 to 104 and a line that is already climbing. No food is involved.',
    startMin: 5 * 60,
    duration: 1440,
    rapid: 'aspart',
    basalMode: 'injection',
    profile: { weight: 68, isf: 48, icr: 12, basalRate: 0.6, startGlucose: 110, egpBaseline: 0.5 },
    startEffects: [{ type: 'egp', value: 0.3, dur: 240, label: 'Dawn hormones' }],
    goals: [...baseRules, 'Notice the rise early and do not over-correct it.'],
    intro: 'It is 05:00 and you have eaten nothing since yesterday. Growth hormone, cortisol and glucagon are released overnight and tell the liver to make glucose. The injection you took last night is still working, but not quite enough. This rise is not a mistake you made — it is the body preparing to wake up.',
    events: [
      {
        at: 30, kind: 'moment', title: 'Climbing before breakfast',
        text: 'The CGM reads 118 and the arrow is angled up. You have not eaten. There is half an hour before breakfast.',
        hint: 'A dawn rise that starts without food is usually handled with a small correction or a short walk, not with a large dose that will still be working at breakfast.',
        options: [
          { label: 'A short walk before breakfast', detail: '10 minutes · gentle dip', effect: { type: 'exercise', value: 0.25, dur: 25, label: 'Morning walk' } },
          { label: 'Wait and watch the trend', detail: 'No activity · the rise may continue', skip: true },
        ],
      },
      {
        at: 150, kind: 'meal', title: 'Breakfast',
        text: '07:30. The rise has mostly passed. Whole-wheat toast or a bagel before work?',
        hint: 'If the dawn rise is still active, a correction stacked on top of the breakfast dose will land hours later.',
        options: [
          { label: 'Whole-wheat toast and cheese', detail: '26 g carbs · slow', eat: [{ food: 'tamBugday', n: 2 }, { food: 'kahvaltiTabagi' }] },
          { label: 'Sesame bagel and tea', detail: '48 g carbs · fast', eat: [{ food: 'simit' }, { food: 'cay' }] },
          { label: 'Yogurt and nuts', detail: '14 g carbs · low', eat: [{ food: 'yogurt' }, { food: 'kuruyemis' }] },
        ],
      },
      {
        at: 420, kind: 'meal', title: 'Lunch',
        text: 'Noon. Lentil soup, bread and a salad — the usual desk lunch.',
        options: [
          { label: 'Lentil soup, bread, salad', detail: '35 g carbs · low GI', eat: [{ food: 'mercimek' }, { food: 'beyazEkmek' }, { food: 'tavukSalata' }] },
          { label: 'Bulgur and chicken', detail: '44 g carbs · slower', eat: [{ food: 'bulgur' }, { food: 'tavukSalata' }] },
          { label: 'Chicken salad only', detail: '6 g carbs', eat: [{ food: 'tavukSalata' }] },
        ],
      },
      {
        at: 780, kind: 'moment', title: 'The afternoon dip',
        text: '18:00. The morning dose is long finished and glucose is drifting down faster than usual.',
        hint: 'Late-afternoon dips are common when a morning correction is still echoing. Fifteen grams of fast carbs now is cheaper than an evening of chasing lows.',
        options: [
          { label: 'Fruit and a few nuts', detail: '26 g carbs · steady', eat: [{ food: 'elma' }, { food: 'kuruyemis' }] },
          { label: 'Glucose tablets', detail: '12 g carbs · fast', eat: [{ food: 'glukozTablet' }] },
          { label: 'Nothing, wait for dinner', detail: 'Risk of a low before dinner', skip: true },
        ],
      },
      {
        at: 960, kind: 'meal', title: 'Dinner',
        text: '21:00. Pasta with chicken, then an early night.',
        options: [
          { label: 'Pasta and chicken', detail: '48 g carbs', eat: [{ food: 'makarna' }, { food: 'tavukSalata' }] },
          { label: 'Lentil soup and yogurt', detail: '28 g carbs · gentle', eat: [{ food: 'mercimek' }, { food: 'yogurt' }] },
        ],
      },
    ],
  },

  {
    id: 'nightOut',
    title: 'Night Out',
    subtitle: 'Alcohol',
    icon: '🍻',
    refTir: 92,
    tag: 'Alcohol',
    blurb: 'Dinner and drinks with friends. Alcohol stops the liver releasing glucose, and the drop arrives before bed.',
    startMin: 18 * 60,
    duration: 1440,
    rapid: 'lispro',
    basalMode: 'pump',
    profile: { weight: 78, isf: 50, icr: 12, basalRate: 0.8, startGlucose: 126, egpBaseline: 0.55 },
    goals: [...baseRules, 'Go to bed with a plan for the night, not just a number.'],
    intro: 'It is 18:00 and you are meeting friends. Two things will happen tonight: a fatty dinner arrives late, and alcohol quietly switches off the liver glucose you rely on. Insulin keeps working either way. The low that follows a night out arrives around 22:00, while you still feel fine — and what you do then decides the rest of the night.',
    events: [
      {
        at: 75, kind: 'meal', title: 'Dinner out',
        text: 'The table orders pizza and a shared salad. You are hungry before the drinks arrive.',
        hint: 'Fat delays the carbs by hours. Dosing for the whole pizza up front leaves insulin waiting with nothing to cover late.',
        options: [
          { label: 'Creamy pasta and bread', detail: '95 g carbs · very fatty', eat: [{ food: 'kremaliMakarna' }, { food: 'beyazEkmek' }] },
          { label: 'Two pizzas for the table', detail: '116 g carbs · very fatty', eat: [{ food: 'pizza', n: 2 }] },
          { label: 'Pizza, fries and cheesecake', detail: '133 g carbs · the long night', eat: [{ food: 'pizza' }, { food: 'patates' }, { food: 'cheesecake' }] },
        ],
      },
      {
        at: 180, kind: 'moment', title: 'Another round?',
        text: 'The glasses are empty. Everyone is ordering. You have insulin on board from dinner.',
        hint: 'Alcohol blocks hepatic glucose output for hours. With active insulin and no liver supply, the line drops while you sleep — and a pump keeps delivering.',
        options: [
          { label: 'Sparkling water this round', detail: 'No alcohol · the safe choice', skip: true },
          { label: 'One beer', detail: 'Liver output down for ~7 h', effect: { type: 'egp', value: -0.22, dur: 420, label: 'Alcohol' } },
          { label: 'Two beers and a dessert', detail: 'Sugar now, a low later', effect: { type: 'egp', value: -0.26, dur: 420, label: 'Alcohol' }, eat: [{ food: 'baklava', n: 2 }] },
        ],
      },
      {
        at: 240, kind: 'moment', title: 'The line turns',
        text: '22:00. Dinner is finished, the walk home is close, and the CGM has started to fall through 120 with the arrow angled down. Alcohol switched the liver off and the dinner insulin is still working.',
        hint: 'This is the drop the whole evening builds towards, and it arrives before bed, not after. Fast carbs now, then a recheck in fifteen minutes beats watching the line.',
        options: [
          { label: 'Glucose tablets now, recheck in 15', detail: '24 g fast carbs', eat: [{ food: 'glukozTablet' }, { food: 'glukozTablet' }] },
          { label: 'Fruit juice', detail: '16 g fast carbs', eat: [{ food: 'meyveSuyu' }] },
          { label: 'Ignore it, you feel fine', detail: 'The fall continues', danger: true },
        ],
      },
      {
        at: 330, kind: 'moment', title: 'Walking home',
        text: '23:30. It is a twenty-minute walk and the night air is cold.',
        hint: 'Walking home after a meal and a drink adds muscle uptake to a liver that is already quiet.',
        options: [
          { label: 'Walk home', detail: '20 minutes · extra uptake', effect: { type: 'exercise', value: 0.35, dur: 25, label: 'Walk home' } },
          { label: 'Take a taxi', detail: 'No extra activity', skip: true },
        ],
      },
      {
        at: 450, kind: 'moment', title: 'Before bed',
        text: '01:00. You are home and tired. The CGM reads 132 and is drifting down slowly.',
        hint: 'Bed is the last checkpoint. Going to bed on a falling line, with alcohol on board, is how a night low happens. A pump has one more tool: less insulin while you sleep.',
        options: [
          { label: 'Lower the basal overnight and sleep', detail: 'Temp basal 60% for 6 h', tempBasal: { percent: 60, dur: 360 } },
          { label: 'Slow carbs before sleep', detail: 'Milk, bread and nuts · 37 g', eat: [{ food: 'sut' }, { food: 'beyazEkmek', n: 2 }, { food: 'kuruyemis' }] },
          { label: 'Set a 03:00 alarm and sleep', detail: 'Check in two hours', skip: true },
          { label: 'Nothing, straight to bed', detail: 'The fall continues', skip: true },
        ],
      },
      {
        at: 780, kind: 'meal', title: 'Late breakfast',
        text: '11:00. A slow start, and you are hungry enough to eat properly after a broken night.',
        options: [
          { label: 'Bulgur, yogurt and fruit', detail: '56 g carbs · slow', eat: [{ food: 'bulgur' }, { food: 'yogurt' }, { food: 'muz' }] },
          { label: 'Full plate: eggs, toast and bulgur', detail: '71 g carbs · a proper meal', eat: [{ food: 'kahvaltiTabagi' }, { food: 'beyazEkmek', n: 2 }, { food: 'bulgur' }] },
        ],
      },
    ],
  },

  {
    id: 'slowStomach',
    title: 'Slow Stomach',
    subtitle: 'Gastroparesis',
    icon: '🐌',
    refTir: 92,
    tag: 'Digestion',
    blurb: 'Food arrives hours late. The dose peaks before the meal does, then the meal outlasts the dose.',
    startMin: 7 * 60,
    duration: 1440,
    rapid: 'aspart',
    basalMode: 'pump',
    profile: { weight: 62, isf: 55, icr: 14, basalRate: 0.55, startGlucose: 112, egpBaseline: 0.5 },
    goals: [...baseRules, 'Expect the rise late, and keep glucose from swinging both ways.'],
    intro: 'Nerve damage from years of diabetes can slow the stomach down. Food sits there and arrives in the blood two, three, even four hours later. A normal pre-meal bolus now peaks before the food does: you dip first, then climb for hours. Today you have three meals and one rule — the dose has to keep up with the stomach, not with the clock.',
    events: [
      {
        at: 60, kind: 'meal', title: 'A careful breakfast',
        text: '08:00. You keep breakfast small because you know how it sits.',
        hint: 'With a slow stomach, a smaller dose given closer to the meal beats a large dose given early.',
        options: [
          { label: 'Toast and yogurt', detail: '21 g carbs · small', eat: [{ food: 'tamBugday' }, { food: 'yogurt' }] },
          { label: 'Full breakfast plate', detail: '10 g carbs · mostly fat and protein', eat: [{ food: 'kahvaltiTabagi' }] },
          { label: 'Skip breakfast', detail: '0 g carbs', skip: true },
        ],
      },
      {
        at: 240, kind: 'moment', title: 'Full and flat',
        text: '11:00. You still feel full from breakfast and the CGM has barely moved.',
        hint: 'A flat line after eating does not mean the food is gone. It means it has not arrived yet.',
        options: [
          { label: 'Wait, no extra insulin', detail: 'Let the meal arrive', skip: true },
          { label: 'A small correction now', detail: 'Treat the quiet line', skip: true },
        ],
      },
      {
        at: 360, kind: 'meal', title: 'Lunch, three hours late',
        text: '13:00. You are finally hungry. Pasta with a creamy sauce — heavy, like everything today.',
        hint: 'High-fat meals can arrive four hours later. One bolus cannot cover both the front and the tail.',
        options: [
          { label: 'Creamy pasta', detail: '70 g carbs · 32 g fat', eat: [{ food: 'kremaliMakarna' }] },
          { label: 'Creamy pasta and a slice of bread', detail: '95 g carbs · very fatty', eat: [{ food: 'kremaliMakarna' }, { food: 'beyazEkmek' }] },
          { label: 'Soup and bread', detail: '35 g carbs · lower fat', eat: [{ food: 'mercimek' }, { food: 'beyazEkmek' }] },
        ],
      },
      {
        at: 540, kind: 'moment', title: 'Nausea at 16:00',
        text: 'The lunch is still sitting there. You feel sick and the CGM is climbing through 220.',
        hint: 'Nausea plus a late rise is the classic gastroparesis afternoon. Fluid carbs and small corrections beat a large dose into a stalled stomach.',
        options: [
          { label: 'Sip juice and rest', detail: '16 g fast carbs', eat: [{ food: 'meyveSuyu' }] },
          { label: 'Lie down and wait', detail: 'The rise continues', skip: true },
        ],
      },
      {
        at: 780, kind: 'meal', title: 'A light dinner',
        text: '20:00. Something small and low in fat, so the night is calmer than the day.',
        options: [
          { label: 'Creamy pasta and bread', detail: '95 g carbs · very fatty', eat: [{ food: 'kremaliMakarna' }, { food: 'beyazEkmek' }] },
          { label: 'Pizza and soup', detail: '78 g carbs · fatty', eat: [{ food: 'pizza' }, { food: 'mercimek' }] },
          { label: 'Creamy pasta', detail: '70 g carbs · 32 g fat', eat: [{ food: 'kremaliMakarna' }] },
        ],
      },
      {
        at: 1020, kind: 'moment', title: 'Midnight check',
        text: '00:00. The dinner has not finished arriving and you are going to bed.',
        hint: 'A late-arriving meal plus a bed-time dose is a recipe for a 03:00 low.',
        options: [
          { label: 'Set an alarm for 03:00', detail: 'Check before the night peak turns', skip: true },
          { label: 'Sleep through', detail: 'No check tonight', skip: true },
        ],
      },
    ],
  },

  {
    id: 'shiftWork',
    title: 'Night Shift',
    subtitle: 'Rhythm',
    icon: '🌃',
    refTir: 81,
    tag: 'Sleep',
    blurb: 'You sleep while the sun is up and eat at 02:00. The body still keeps its own clock.',
    startMin: 19 * 60,
    duration: 1440,
    rapid: 'aspart',
    basalMode: 'injection',
    profile: { weight: 74, isf: 46, icr: 11, basalRate: 0.68, startGlucose: 142, egpBaseline: 0.55 },
    goals: [...baseRules, 'Keep the day inside range even when the hours are upside down.'],
    intro: 'It is 19:00 and your shift starts in an hour. You will eat at 20:00, again at 02:00, and sleep from 10:00 tomorrow. The insulin does not know what time it is, but cortisol and body temperature still follow their own rhythm — which is why night-shift glucose is harder to hold steady.',
    events: [
      {
        at: 60, kind: 'meal', title: 'Pre-shift dinner',
        text: '20:00. You eat before the shift because there is no proper break later.',
        options: [
          { label: 'Rice, chicken and salad', detail: '51 g carbs', eat: [{ food: 'pilav' }, { food: 'tavukSalata' }] },
          { label: 'Bulgur and beans', detail: '66 g carbs · slow', eat: [{ food: 'bulgur' }, { food: 'fasulye' }] },
          { label: 'Sandwich and milk', detail: '25 g carbs', eat: [{ food: 'beyazEkmek', n: 2 }, { food: 'sut' }] },
        ],
      },
      {
        at: 300, kind: 'moment', title: 'The 00:00 drag',
        text: 'Midnight. The corridor is quiet. You are fighting sleep and the coffee machine is right there.',
        hint: 'Caffeine without carbs is fine for glucose but does nothing for the sleep debt that makes the next day harder.',
        options: [
          { label: 'Black coffee', detail: '0 g carbs', eat: [{ food: 'cay' }] },
          { label: 'Coffee and a biscuit', detail: '20 g carbs', eat: [{ food: 'cay' }, { food: 'cikolata' }] },
          { label: 'Walk the floor instead', detail: 'Light activity', effect: { type: 'exercise', value: 0.2, dur: 20, label: 'Walking the floor' } },
        ],
      },
      {
        at: 420, kind: 'meal', title: '02:00 break',
        text: 'The canteen is open for twenty minutes. Everyone eats now, because this is the only pause.',
        options: [
          { label: 'Lentil soup and bread', detail: '35 g carbs', eat: [{ food: 'mercimek' }, { food: 'beyazEkmek' }] },
          { label: 'Toast and cheese', detail: '28 g carbs', eat: [{ food: 'tamBugday', n: 2 }, { food: 'kahvaltiTabagi' }] },
          { label: 'Just tea', detail: '0 g carbs', skip: true },
        ],
      },
      {
        at: 660, kind: 'moment', title: 'Driving home',
        text: '07:00. The sun is up, the shift is over and you have a thirty-minute drive.',
        hint: 'Driving on a falling line is the risk nobody talks about. Check before you turn the key.',
        options: [
          { label: 'Check, then a small snack if low', detail: 'Safety first', eat: [{ food: 'kuruyemis' }] },
          { label: 'Drive straight home', detail: 'No check', skip: true },
        ],
      },
      {
        at: 780, kind: 'meal', title: 'Breakfast before sleep',
        text: '10:00. You will sleep until the evening. Eating now means the food and the sleep overlap.',
        hint: 'The long sleep is the danger window: nobody is watching the line, and the last dose is still active.',
        options: [
          { label: 'Yogurt, nuts and fruit', detail: '35 g carbs · steady', eat: [{ food: 'yogurt' }, { food: 'kuruyemis' }, { food: 'elma' }] },
          { label: 'Big breakfast plate', detail: '23 g carbs', eat: [{ food: 'kahvaltiTabagi' }, { food: 'tamBugday', n: 2 }] },
          { label: 'Sleep without eating', detail: '0 g carbs', skip: true },
        ],
      },
    ],
  },

  {
    id: 'pumpFailure',
    title: 'No Delivery',
    subtitle: 'Pump failure',
    icon: '⚠️',
    refTir: 87,
    tag: 'Pump',
    blurb: 'The pump is humming and nothing is arriving. The line climbs and the ketones come before the alarm does.',
    startMin: 8 * 60,
    duration: 1440,
    rapid: 'aspart',
    basalMode: 'pump',
    profile: { weight: 70, isf: 50, icr: 12, basalRate: 0.71, startGlucose: 142, egpBaseline: 0.52 },
    startEffects: [{ type: 'egp', value: 0.5, dur: 480, label: 'Infusion set blocked' }],
    goals: [...baseRules, 'Recognise a pump failure before the ketones do.'],
    intro: 'At 06:00 you bolused for breakfast and the pump clicked as usual. By 08:00 glucose is 142 and rising, and the pump still says it is delivering. A kinked cannula looks exactly like a working pump — the reservoir empties, the history fills, and none of it reaches you. Without insulin the body starts breaking down fat, and that is when the day stops being about a number.',
    events: [
      {
        at: 75, kind: 'moment', title: 'Rising with no reason',
        text: '09:15. You have not eaten since breakfast and the line has climbed for an hour. The pump reports no alarm.',
        hint: 'High and rising with no food and a pump: suspect the site before you suspect the meal. Ketones, a new set, and insulin by pen in a fresh spot are the three-part answer.',
        options: [
          { label: 'Change the set, then bolus by pen', detail: 'New site · insulin flows again', effect: { type: 'egp', value: -0.5, dur: 240, label: 'New infusion set' } },
          { label: 'Bolus again through the pump', detail: 'Same site · may not arrive', skip: true },
          { label: 'Wait and see', detail: 'The climb continues', danger: true },
        ],
      },
      {
        at: 180, kind: 'moment', title: 'Checking ketones',
        text: '11:00. The strip turns purple: blood ketones 1.4 mmol/L. You feel thirsty and slightly sick.',
        hint: 'Ketones with high glucose is the warning before DKA. Water, insulin that actually arrives, and a recheck in two hours; if you keep vomiting, it is a hospital problem, not a game.',
        options: [
          { label: 'Water, insulin, recheck in 2 h', detail: 'The standard sick-day response', effect: { type: 'egp', value: -0.05, dur: 60, label: 'Fluids' } },
          { label: 'Ignore the ketones', detail: 'They climb with the glucose', danger: true },
        ],
      },
      {
        at: 300, kind: 'meal', title: 'Lunch, carefully',
        text: '13:00. The line is finally turning. You are hungry but wary of food.',
        options: [
          { label: 'Soup and bread', detail: '35 g carbs · gentle', eat: [{ food: 'mercimek' }, { food: 'beyazEkmek' }] },
          { label: 'Salad and grilled chicken', detail: '8 g carbs', eat: [{ food: 'tavukSalata' }] },
          { label: 'Skip lunch', detail: '0 g carbs', skip: true },
        ],
      },
      {
        at: 540, kind: 'moment', title: 'The replacement set',
        text: '17:00. The high is over, but the set you changed this morning is on your abdomen and you have a spare.',
        hint: 'A site that failed once can fail again in the same spot. Rotating the site is the boring habit that prevents the repeat.',
        options: [
          { label: 'Move it to the other side', detail: 'Rotate the site', effect: { type: 'egp', value: -0.04, dur: 30, label: 'Rotated site' } },
          { label: 'Leave it where it is', detail: 'Same spot', skip: true },
        ],
      },
      {
        at: 720, kind: 'meal', title: 'Dinner',
        text: '20:00. A normal dinner, for once, with a working site and a line in range.',
        options: [
          { label: 'Rice, chicken and salad', detail: '51 g carbs', eat: [{ food: 'pilav' }, { food: 'tavukSalata' }] },
          { label: 'Bulgur and beans', detail: '66 g carbs · slow', eat: [{ food: 'bulgur' }, { food: 'fasulye' }] },
        ],
      },
      {
        at: 960, kind: 'moment', title: 'Before sleep',
        text: '00:00. The last set change was this morning. You are tired and the reservoir is nearly empty.',
        hint: 'Changing a reservoir at midnight, half asleep, is how the next failure happens. Do it now, while you are still awake enough to do it properly.',
        options: [
          { label: 'Change the reservoir now', detail: 'Boring, but done right', skip: true },
          { label: 'Top it up tomorrow', detail: 'Runs dry overnight', danger: false, skip: true },
        ],
      },
    ],
  },
];

/* The sourced array is the only place a number is written by hand: difficulty is
   whatever `refTir` measures. tools/measure.mjs refreshes it; the audit fails if it
   is stale, so the label cannot drift away from the engine. */
// the hand-written days first, then the later additions (two full days and the drills)
const ALL_SOURCE = [...SCENARIO_SOURCE, ...EXTRA_SCENARIOS];

export const SCENARIOS = ALL_SOURCE.map((s) => ({ ...s, difficulty: levelFor(s.refTir) }));

/** The raw entries, for tools that check what was written rather than what was derived. */
export const SCENARIO_SOURCE_RAW = ALL_SOURCE;

export const SCENARIO_MAP = Object.fromEntries(SCENARIOS.map((s) => [s.id, s]));

/* ============================================================
   Guide content
   ============================================================ */

export const INFO = {
  ins: `
    <h3>Three numbers, one curve</h3>
    <p>Every insulin has an <b>onset</b>, a <b>peak</b> and a <b>duration</b>. Those three numbers answer the question "when should I dose, and when should I eat?"</p>
    <table class="info-table">
      <tr><th>Insulin</th><th>Onset</th><th>Peak</th><th>Duration</th></tr>
      <tr><td>Aspart / Lispro</td><td>15 min</td><td>70–80 min</td><td>5 h</td></tr>
      <tr><td>Fiasp (ultra-rapid)</td><td>8 min</td><td>50 min</td><td>4.5 h</td></tr>
      <tr><td>Glargine / Detemir</td><td>1–1.5 h</td><td>none (flat)</td><td>20–24 h</td></tr>
    </table>
    <h3>Why before the meal?</h3>
    <p>A fast meal peaks about 45 minutes after the first bite. Aspart peaks around minute 70. If you dose <i>after</i> eating, carbs are already raising glucose while insulin is still weak: you go up first, then down. That mismatch is the single most common timing error.</p>
    <h3>Insulin on board</h3>
    <p>Part of every dose is still working. IOB is "insulin still in the blood with work left to do". If you ignore it when you dose again, doses stack — and the low arrives hours later, when you have stopped thinking about it.</p>
    <p>In this simulation, IOB is literally the unspent area under the action curve.</p>
  `,
  carb: `
    <h3>Glycemic index</h3>
    <p>The same amount of carbohydrate does not arrive at the same speed. GI is a 0–100 scale where 100 is pure glucose.</p>
    <ul>
      <li><b>High (70+)</b>: white bread, bagels, potatoes, watermelon — a fast peak and a fast fall.</li>
      <li><b>Medium (56–69)</b>: pasta, banana, ice cream.</li>
      <li><b>Low (55 and below)</b>: bulgur, lentils, beans, apple, milk, nuts — slow, long peaks.</li>
    </ul>
    <h3>Fat and protein</h3>
    <p>Fat slows gastric emptying. In a pizza, part of the carbohydrate arrives three to four hours later. A single bolus looks "insufficient" two hours in — and too much four hours in. That is the <b>pizza effect</b>.</p>
    <h3>Counting carbs</h3>
    <p>One slice of bread is about 15 g, a serving of rice about 45 g, a medium apple about 20 g. Divide the total by your insulin-to-carb ratio:</p>
    <div class="formula">bolus = carbs (g) ÷ ICR</div>
    <h3>Rescue carbs</h3>
    <p>For a low, fatty or protein-heavy food is the wrong tool: chocolate and milk take too long. Take 15 g of fast carbs (glucose tablets, juice), wait 15 minutes, then check again.</p>
  `,
  rules: `
    <h3>The rules of the game</h3>
    <ul>
      <li><b>Bolus 10–15 minutes before eating.</b> Match the two peaks.</li>
      <li><b>Count IOB.</b> New dose = need − insulin already working.</li>
      <li><b>Do not correct a fast fall.</b> Insulin is still on the way; adding more buys a low.</li>
      <li><b>Reduce the bolus before exercise</b>, or eat. Muscle makes insulin work harder.</li>
      <li><b>Never stop basal on a sick day.</b> Infection raises needs, it does not remove them.</li>
      <li><b>Do not go to bed below 100.</b> A night low is hard to notice.</li>
      <li><b>Split the bolus for fatty meals.</b> Give part of it 1.5–2 hours later.</li>
    </ul>
    <h3>How the score works</h3>
    <p>Four components: time in range (60%), time not below 70 (15%), time not above 250 (15%), and avoiding insulin stacking (10%). A severe low costs you twice — it eats into both time in range and the low component — which is why it is the most expensive mistake.</p>
  `,
  model: `
    <h3>What this simulation actually computes</h3>
    <p>Three layers: an insulin action curve, carb absorption, and a glucose balance.</p>
    <h3>1. Insulin action</h3>
    <p>Rapid insulin uses a two-part curve defined by a peak <i>p</i> and an end <i>d</i>: a soft rise, then a long, thick tail.</p>
    <div class="formula">f(t) = smoothstep(0, p, t)          , 0 ≤ t ≤ p
f(t) = (d − t) / (d − p)             , p &lt; t &lt; d</div>
    <p>The curve is normalised so its area is one unit. That keeps two rules true at once: IOB is the unspent area, and one unit of insulin lowers glucose by ISF in total. Long-acting insulin uses a smoothed trapezoid instead.</p>
    <p>The shape produces a realistic IOB profile: about half spent by two hours, eighty percent by four. That is where the game's "wait, it is still working" feeling comes from.</p>
    <h3>2. Carb absorption</h3>
    <p>Three compartments: stomach (S), intestine (I) and a fast fraction (Q).</p>
    <div class="formula">dS/dt = −k₁·S
dI/dt = k₁·S − k₂·I
absorption = k₂·I + k_q·Q   (g/min)</div>
    <p><i>k₁</i> is gastric emptying (strongly reduced by fat and protein), <i>k₂</i> is intestinal absorption (raised by glycemic index). <i>Q</i> is the quickly digested part of the meal; it grows for liquids and rescue carbs. That is why pizza produces an early rise and a tail lasting hours.</p>
    <h3>3. Glucose balance</h3>
    <div class="formula">dG/dt = EGP + absorption·k − I·ISF − exercise − renal</div>
    <p><b>EGP</b> is hepatic glucose output (balanced by basal insulin), <b>I</b> is instantaneous insulin action in U/min, <b>ISF</b> is insulin sensitivity. Below 72 mg/dL a counter-regulatory response raises EGP; above 180 the renal threshold kicks in.</p>
    <h4>Ketones</h4>
    <p>Above 200 mg/dL the model starts accumulating a ketone reading, in mmol/L. It is a one-way marker: a long high with a pump is what makes the strip turn, and insulin, fluid and a working site bring it down. It never feeds back into glucose, so a reading can be added or removed without changing the day.</p>
    <h3>Limits</h3>
    <p>This is a teaching model, not a dosing calculator. Real glucose also depends on sleep, hormones, absorption differences, injection sites and a hundred other things.</p>
  `,
};
