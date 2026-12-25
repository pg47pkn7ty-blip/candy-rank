// content.js: subject list and daily messages. Text only. Edit freely.
// All messages were written for this app. None is a quotation.

/** The 19 MBBS subjects. AIIMS publishes no subject list for INI-CET; the paper covers MBBS. */
export const SUBJECTS = [
  'Anatomy', 'Physiology', 'Biochemistry',
  'Pathology', 'Pharmacology', 'Microbiology', 'Forensic Medicine', 'Community Medicine',
  'Medicine', 'Surgery', 'Obstetrics and Gynaecology', 'Pediatrics',
  'Orthopaedics', 'Ophthalmology', 'ENT',
  'Dermatology', 'Psychiatry', 'Radiology', 'Anaesthesia',
];

/**
 * World of Revision progress as shown in Marrow on 23 Dec 2026: [done, total].
 * Used once, to fill subjects that have no numbers yet.
 */
export const START_VIDEOS = {
  Anatomy: [5, 12], Biochemistry: [11, 11], Physiology: [16, 16], Pharmacology: [3, 13], Microbiology: [0, 14], Pathology: [4, 15],
  'Community Medicine': [1, 18], 'Forensic Medicine': [0, 10], Ophthalmology: [0, 12], ENT: [0, 15], Anaesthesia: [7, 9], Dermatology: [3, 7],
  Psychiatry: [1, 6], Radiology: [4, 9], Medicine: [7, 43], Surgery: [3, 15], Orthopaedics: [1, 12], Pediatrics: [0, 16],
  'Obstetrics and Gynaecology': [8, 18],
};
export const START_DATE = '2026-12-23';
export const START_MODULES = { done: 0, total: 144 };

/** A kind line about you. One per day. */
export const AFFIRMATIONS = [
  'I am allowed to learn slowly and still arrive.',
  'I finished MBBS. I can do hard things.',
  'One honest hour today is enough to be proud of.',
  'My worth is not my rank.',
  'I do not need a perfect day. I need a started one.',
  'I can be nervous and prepared at the same time.',
  'I am building a memory, one small sweet at a time.',
  'I learn from wrong answers without calling myself wrong.',
  'Rest is part of my plan, not a break from it.',
  'I am not behind. I am here, and I am working.',
  'My pace is mine. I keep it.',
  'I trust the work I have already done.',
  'I can begin again at any hour of the day.',
  'I am kind to myself when I forget. Then I revise.',
  'I do not have to feel ready to begin.',
  'Small steps count. I am taking one now.',
  'I am more than one exam, and I can still give it my best.',
  'My effort today is a gift to the doctor I am becoming.',
  'I can put the phone down and pick myself up.',
  'I am calm. I am curious. I am coming back to the page.',
  'I have learned difficult things before. This is one more.',
  'I choose progress over panic.',
  'I can ask for help. Strong people do.',
  'My mind works better when I sleep, so I let it sleep.',
  'I compare myself only with who I was last week.',
  'I am patient with the topics that take me longer.',
  'I deserve breaks, water and proper food.',
  'I can hold a big dream and a small to-do list together.',
  'A bad mock is information. It is not a verdict on me.',
  'I show up, even on ordinary days.',
  'I am proud of the study no one sees.',
  'I let go of yesterday. Today has its own hours.',
  'I can do one more question. Then I can stop.',
  'I am steady, even when the syllabus feels loud.',
  'My patients will one day thank this version of me.',
  'I speak to myself the way I speak to a friend.',
  'I do not need to know everything to do well.',
  'I am someone who comes back.',
  'My focus grows each time I return to it.',
  'I can be tired today and strong tomorrow.',
  'I celebrate finishing, not only winning.',
  'I am allowed to be proud before the result.',
  'I make room for joy while I prepare.',
  'I am doing this for a life I chose.',
  'One subject at a time, I am waking them all up.',
  'I breathe out. I read the next line.',
  'I can miss a day and lose nothing that matters.',
  'I am learning to trust my first clear thought.',
  'I carry good people with me into this exam.',
  'I am enough today, and I am still growing.',
];

/** A study nudge for INI-CET. One per day. */
export const STUDY_LINES = [
  'Do 20 MCQs before you open the notes. They show you what to read.',
  'Wrong answers cost marks in INI-CET. Practise leaving a question on purpose.',
  'Revise one old topic before you start a new one.',
  'Write down the one line that would have saved you a mark today.',
  'Read the last line of the question first. Then read the case.',
  'Close the book and say the topic aloud. The gaps will show themselves.',
  'Pick your weakest subject. Give it the first hour, not the last.',
  'A short subject finished today is a full subject you own.',
  'Look at one image today: an X-ray, a slide, a fundus or a skin lesion.',
  'Make a mistake notebook. Read it more often than the textbook.',
  'Study with a clock today. The exam has one.',
  'After each block of questions, spend equal time on the explanations.',
  'Before you mark an option, say why each other option is wrong.',
  'Integrated questions reward links. Join one basic science fact to one clinical case.',
  'Revise volatile facts in small daily doses, not in one long sitting.',
  'If two options look right, return to the exact words of the question.',
  'Finish the chapter you left halfway. Half chapters feel heavier.',
  'One table, learned well, beats five pages read quickly.',
  'Solve previous-year questions today. Learn the topic, not just the answer.',
  'Teach one concept to a friend, a sibling or the wall.',
  'Take a mock when it is due, not when you feel ready.',
  'Review your last mock. Sort each error: did not know, misread, or guessed.',
  'Guess less, reason more. Count how many of today’s answers were guesses.',
  'Draw it from memory: one pathway, one plexus or one cycle.',
  'Put your phone in another room for the next 45 minutes.',
  'Revise what you read yesterday for ten minutes. Then start today.',
  'Choose three topics for today. Finish three, not thirteen.',
  'Short subjects are friendly marks. Visit one this week.',
  'Read the question for age, duration and the first symptom.',
  'Do one mixed set today. The real paper does not announce the subject.',
  'Stop adding sources. Revise the ones you already have.',
  'Mark the topics you avoid. Open one of them today.',
  'Use your ward or internship cases. A patient is the best mnemonic.',
  'Practise a full timed set this week, without pausing.',
  'Learn normal values in small groups. Test yourself at dinner.',
  'When accuracy drops, slow down before you add more questions.',
  'Next step, best step, most likely: notice which one is being asked.',
  'Three revisions beat one perfect reading.',
  'Tag today’s hardest question. Meet it again next week.',
  'Read a drug by its class first, then its exceptions.',
  'End today’s study by writing tomorrow’s first topic.',
  'Do not carry one hard question into the next one. Leave it and move.',
  'Classification, investigation of choice, treatment of choice: check all three.',
  'Revise community medicine formulas with one worked example each.',
  'Your notes should get shorter with every revision.',
  'Start with five easy questions. Momentum is real.',
  'Match your study hour to your exam hour once this week.',
  'Learn the eponym together with the picture.',
  'Protect your sleep. Tonight’s sleep holds today’s reading.',
];

/** Used in place of the study line while the videos are going on (no MCQs logged yet). */
export const VIDEO_LINES = [
  'Pick any subject you feel like today. Every one of them counts.',
  'One video now. Decide about the next one after it.',
  'Pause the video and answer before the teacher does.',
  'Watch at the speed you can follow, not the speed you can boast about.',
  'After each video, close your eyes and say three things from it.',
  'Notes open, phone away, video on. That is the whole recipe.',
  'Do not rewrite the notes. Add only what you keep forgetting.',
  'A half-watched video is waiting for you. Finish that one first.',
  'Mix a long subject with a short one today.',
  'Star the parts you had to rewind. Those are your revision list.',
  'Two focused videos beat five in the background.',
  'Chai in one hand, notes in the other. Begin.',
  'Watch the topic you keep skipping. Just the first ten minutes.',
  'Tired of one subject? Switch. No order to follow here.',
  'Before a new video, glance at the last page of yesterday.',
  'Draw the one table the teacher spent the longest on.',
  'Make today a small-subject day and finish something whole.',
  'Stand up between videos. Your back is also preparing.',
  'Count videos understood, not videos played.',
  'Explain today’s best video to someone in one minute.',
  'If your mind wanders twice, take a coffee break and come back.',
  'The video bar moves only when you press play. Press play.',
  'Keep a tiny list of drugs and doses from today’s videos.',
  'End with an easy video. Leave the desk happy.',
  'Morning brain gets the hard subject. Evening brain gets the friendly one.',
  'One subject almost done? Give it today and wake that crown.',
  'Your future self will revise from today’s notes. Be kind to her.',
];

/** One name per level. The last name stays for all higher levels. */
export const LEVEL_NAMES = ['Sugar Grain', 'Cocoa Bean', 'Toffee Starter', 'Truffle Learner', 'Brownie Brain', 'Eclair Genius', 'Macaron Master',
  'Cupcake Captain', 'Croissant Commander', 'Praline Ranker', 'Cheesecake Guru', 'Mille-feuille Maestro', 'Ganache Magician', 'Dessert Doctor', 'Candy Consultant', 'Sweet Topper'];

/** Said by the sweets when tapped. */
export const CHEERS = [
  'You showed up. That is the hardest part!', 'I believe in you, extra sugar on top.', 'One more video? I will watch with you.',
  'You are doing so well!', 'Tiny steps, big rank energy.', 'Drink some water, superstar.', 'Look at you, studying and everything!',
  'I saw that focus. Impressive!', 'Go on, make me proud. I already am.', 'Breathe in. Shoulders down. Play.',
  'You and me, one video at a time.', 'Doctor sahab, the next video is ready!', 'Your notes look delicious today.', 'Chai later. Glory first. Or both!',
  'Shine on, gorgeous. That includes your brain.', 'Diamonds are made under pressure. Breaks help too.', 'You are the gem of this whole exam.',
  'Jhumkas on, notes open, let us go!', 'Prettiest doctor-to-be in the library.', 'Another video, another sparkle.', 'Pearls of wisdom, one video at a time.',
];

export const TEA_LINES = ['Chai break! Sip slowly.', 'Adrak chai fixes many things.', 'Cutting chai, full energy.'];
export const COFFEE_LINES = ['Coffee break! Smell it first.', 'Warm mug, calm mind.', 'Sip, stretch, smile.'];

/** Used near the exam in place of the daily study line. Keys are days left. */
export const COUNTDOWN_LINES = {
  7: 'One week left. Revise what you know. Start nothing new.',
  6: 'Read your mistake notebook, cover to cover.',
  5: 'One timed set, then a calm review.',
  4: 'Volatile facts today: tables, values and drugs.',
  3: 'Check your admit card, ID and travel plan. Then revise lightly.',
  2: 'Images and short notes only. Sleep on time.',
  1: 'Light revision, good food, early sleep. The work is done.',
  0: 'Today is the day. Read slowly, breathe, and trust your work. All the best!',
};

/** Same message all day, new one at midnight. dayNumber counts days since 1970. */
export function dailyMessage(dayNumber, daysLeft = null, videosFirst = false) {
  const at = (list) => list[((dayNumber % list.length) + list.length) % list.length];
  return { affirmation: at(AFFIRMATIONS), study: COUNTDOWN_LINES[daysLeft] || at(videosFirst ? VIDEO_LINES : STUDY_LINES) };
}
