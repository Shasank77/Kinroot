/** The questions on the Help page. Only describe what the app does today. */
export interface HelpQuestion {
  question: string;
  answer: string;
}

export interface HelpTopic {
  title: string;
  questions: HelpQuestion[];
}

/** Questions with all the words, those with them in the question first. */
export function searchHelp(query: string): HelpQuestion[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const has = (text: string) => words.every((word) => text.toLowerCase().includes(word));
  const all = HELP_TOPICS.flatMap((topic) => topic.questions);
  const inQuestion = all.filter((q) => has(q.question));
  return [...inQuestion, ...all.filter((q) => !inQuestion.includes(q) && has(`${q.question} ${q.answer}`))];
}

export const HELP_TOPICS: HelpTopic[] = [
  {
    title: 'Signing in',
    questions: [
      {
        question: 'Why is there no password?',
        answer: 'Kinroot emails you a code each time you sign in, so there is no password to remember.',
      },
      {
        question: 'My code hasn’t arrived',
        answer:
          'Check your junk or spam folder, and check that the email address on the screen is right. Then tap Send a new code. If it says too many codes were asked for, wait a minute first.',
      },
      {
        question: 'How do I join my family’s household?',
        answer:
          'Ask for an invitation code. On the first page, tap I have an invitation code, then enter the code, your name and your email. A code works for 7 days.',
      },
    ],
  },
  {
    title: 'Your household',
    questions: [
      {
        question: 'Can people have a picture?',
        answer: 'Yes, an emoji. Open Me and tap Your details, or tap someone under Family, then choose Emoji in the circle.',
      },
      {
        question: 'How do I see the Get started list again?',
        answer: 'If you hid it with steps still to do, tap Show the Get started list again at the top of this page.',
      },
      {
        question: 'How do I add kids or pets?',
        answer: 'Open Me, then Manage users, and tap Add someone you look after. They don’t need an email address or a sign-in.',
      },
      {
        question: 'How do I invite an adult or teen?',
        answer:
          'Open Me, then Manage users, and tap Invite an adult or teen. Share the code with them yourself, because Kinroot doesn’t email it. Sharing is free for up to 4 adults and 2 kids or teens. The Plans page shows what each plan allows.',
      },
      {
        question: 'How do I choose what each person can see?',
        answer:
          'The primary account holder can open Me, then Manage users, and tap a person. Pick Full, Family or Own items, or open Customise to set each area, such as the calendar or tasks.',
      },
      {
        question: 'I started a household by mistake. How do I join my family’s?',
        answer:
          'Open Me, then Sign-in and account, and tap Leave household. Then choose Join with a code. Your jobs and pay come with you. If you are the only adult, the household you leave is deleted.',
      },
      {
        question: 'I lost a phone that was signed in',
        answer: 'On another phone or computer, open Me, then Sign-in and account, and tap Sign out on every device. Sign out on its own covers only the device you are using.',
      },
      {
        question: 'Why can’t I see or change something?',
        answer: 'The primary account holder of your household decides that. Ask them to change it in Manage users.',
      },
    ],
  },
  {
    title: 'Plans, tasks and shopping',
    questions: [
      {
        question: 'What is the difference between an event, an activity, a routine and a task?',
        answer:
          'An event is something on the calendar, such as a dentist visit. An activity is for one person and can have a helper, such as swimming lessons. A routine is a list of steps to tick, such as getting ready for bed. A task is a job you give to one or more people.',
      },
      {
        question: 'How do I make a checklist for a plan?',
        answer:
          'Open the event or activity and tap Add a step, for example bag, lunch and shoes. The steps show with the plan on Today, and anyone on the plan can tick them. If the plan repeats, they start fresh each time.',
      },
      {
        question: 'How do I give someone a task?',
        answer: 'Tap the plus button and choose Task, then pick who it is for. If you type a day or time, such as Bins out Tuesday 7 pm, tap the suggestion under it to set the date. It shows on their Today page, where they can tick it off.',
      },
      {
        question: 'Can I keep a task to myself?',
        answer: 'Yes. Turn on Only me when you add or open a task you made. Nobody else in the household sees it, not even the primary account holder. Turn it off to share the task again.',
      },
      {
        question: 'Can I see my Google or Apple calendar?',
        answer:
          'Yes, in the phone app. Open Me, then Phone calendars, and tap Show my phone calendars. Those events stay on your phone, and only you see them.',
      },
      {
        question: 'How do I add to the shopping list?',
        answer: 'Tap the plus button and choose Shopping item, or open Family and tap Shopping list. Put commas between items to add several at once, and start with a number to set how many, such as 6 bananas. Tap a quick pick under the box, such as Milk, to add it, and tap it again to take it off. Tap Edit beside Quick picks to choose your household’s own, up to 15. Other things you often buy show under them. Change how many with the minus and plus beside an item; at 1, the minus becomes a cross that removes it. If you remove something by mistake, tap Undo at the top.',
      },
      {
        question: 'How do I find a plan, or see the whole month?',
        answer:
          'On Today, tap the magnifying glass to search by name, person or note. Tap a day in the week at the top to go to it. Tap Month to see which days have plans, then tap a day to see its plans under the calendar. On a phone you can also swipe sideways to move to the next day.',
      },
      {
        question: 'I deleted something by mistake',
        answer:
          'Tap Undo at the top of the page within 10 seconds. It works for events, activities, tasks, shifts, workouts and shopping. Other people’s own reminders for it start again as usual.',
      },
      {
        question: 'Can I open a place in maps?',
        answer: 'Yes. Add a place to the event or activity, then open it and tap the place at the top.',
      },
      {
        question: 'Can I copy an event or a shift?',
        answer: 'Yes. Open it and tap Copy to another day. The copy starts a week later, and you can change anything before you add it.',
      },
    ],
  },
  {
    title: 'Work and income',
    questions: [
      {
        question: 'How do I add a shift?',
        answer: 'Open Work and add your job or client first. Then tap the plus button, choose Shift or work, and pick the day and times.',
      },
      {
        question: 'I work the same shifts every week. Do I have to add each one?',
        answer:
          'No. Open Work and tap Regular shifts, then choose the days and times. Kinroot adds them for about a year ahead and keeps going until you stop them. You can still open one shift to change or delete it for that day only.',
      },
      {
        question: 'I work a rotating roster, such as 4 on, 4 off. Can Kinroot add it?',
        answer:
          'Yes. Open Work, tap Regular shifts and choose Rotating roster. Pick a pattern or make your own, set the times, and choose day 1. Before you save, you see the next month and its hours, and your expected pay if your plan includes the income estimate. It also marks the days you and others in your household are off together, if you can see their work times. Family shows those days too.',
      },
      {
        question: 'How do I plan a day off or a holiday?',
        answer:
          'Open Work and tap Days off and holidays, then choose the dates. Your planned shifts on those days no longer count, and family members who can see your work times or the calendar see that you are off. If your plans change, open the time off and cancel it, and the shifts come back.',
      },
      {
        question: 'Can I add rideshare, delivery or freelance work?',
        answer:
          'Yes. Open Work, tap Add a job or client and choose the kind of work. For rideshare and delivery, log the times you were out, then enter what you earned. In Australia and the United States, you can count costs such as fuel in your tax estimate: tap Change tax details on the Work page and add them as deductions.',
      },
      {
        question: 'Can my family see what I earn?',
        answer:
          'No. Your jobs and pay are private to you. People you share the household with can see when you are working, if their settings allow it.',
      },
      {
        question: 'How do I change my country or currency?',
        answer:
          'Open Me and tap Location and currency. The tax estimate covers Australia and the United States. Other countries show income before tax.',
      },
    ],
  },
  {
    title: 'Brief and reminders',
    questions: [
      {
        question: 'How do I change the time of my morning brief?',
        answer: 'Open Me, tap Morning brief, and pick a time. It saves by itself. You can also turn on an evening look at tomorrow.',
      },
      {
        question: 'I’m getting too many reminders',
        answer:
          'Open any plan to turn off its reminder, or change how long before it comes. To stop them all, open Me, tap Activity reminders and turn them all off.',
      },
      {
        question: 'Why am I not getting notifications?',
        answer:
          'They come to the phone app, not the web. Check that Kinroot may send notifications in your phone’s settings, then check Morning brief and Activity reminders under Me.',
      },
    ],
  },
  {
    title: 'Your account',
    questions: [
      {
        question: 'Can I choose dark mode?',
        answer: 'Yes. Open Me, tap Light or dark, and choose Light, Dark or the same as your phone or computer.',
      },
      {
        question: 'Can anyone see my health details?',
        answer: 'No. Only you can see My Health. You can delete it all from the Health tab at any time.',
      },
      {
        question: 'Does Kinroot work offline?',
        answer:
          'Yes, for looking. Kinroot opens and shows what was last saved on your phone or in your browser. Changes you make are sent when you are back online, as long as you keep Kinroot open.',
      },
      {
        question: 'What stays free after the launch offer?',
        answer:
          'Open Me and tap Your plan. It shows the day the offer ends, what stays free after it, and what needs a paid plan. What you have already added stays.',
      },
      {
        question: 'How do I delete my account?',
        answer:
          'Open Me, then Sign-in and account, and tap Delete account. Kinroot tells you what will be deleted and asks you to confirm first.',
      },
    ],
  },
];
