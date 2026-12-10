import { TriviaQuestion } from '../types/statcast';

export const TRIVIA_QUESTIONS: TriviaQuestion[] = [
  {
    id: 'q1',
    question: 'Which Statcast metric measures the ideal combination of exit velocity and launch angle?',
    choices: ['Barrel %', 'Whiff %', 'Sprint Speed', 'Spin Rate'],
    correctIndex: 0,
    fact: 'Barrels require at least 98 MPH exit velocity with an optimal launch angle window.',
  },
  {
    id: 'q2',
    question: 'What was Shohei Ohtani’s historic home run and stolen base milestone in 2024?',
    choices: ['40 / 40', '45 / 45', '50 / 50', '55 / 40'],
    correctIndex: 2,
    fact: 'Ohtani finished with 54 home runs and 59 stolen bases, creating the 50/50 club.',
  },
  {
    id: 'q3',
    question: 'Which shortstop recorded a league-leading 30.5 ft/s Statcast Sprint Speed?',
    choices: ['Elly De La Cruz', 'Bobby Witt Jr.', 'Gunnar Henderson', 'Mookie Betts'],
    correctIndex: 1,
    fact: 'Bobby Witt Jr. topped MLB at 30.5 ft/s while hitting 32 home runs.',
  },
  {
    id: 'q4',
    question: 'Which starter posted a 1.96 ERA with a 102.0 MPH peak fastball?',
    choices: ['Tarik Skubal', 'Zack Wheeler', 'Paul Skenes', 'Shohei Ohtani'],
    correctIndex: 2,
    fact: 'Paul Skenes led qualified rookie phenoms with a 1.96 ERA and 34.8% whiff rate.',
  },
  {
    id: 'q5',
    question: 'At what exit velocity threshold does Statcast classify a batted ball as "Hard-Hit"?',
    choices: ['90 MPH', '95 MPH', '100 MPH', '105 MPH'],
    correctIndex: 1,
    fact: 'Any batted ball hit at 95.0 MPH or higher counts toward Hard-Hit %.',
  },
  {
    id: 'q6',
    question: 'Who led the majors with a 1.159 OPS and 26.9% Barrel Rate?',
    choices: ['Juan Soto', 'Shohei Ohtani', 'Aaron Judge', 'Gunnar Henderson'],
    correctIndex: 2,
    fact: 'Aaron Judge paired 58 home runs with a 26.9% barrel rate and 1.159 OPS.',
  },
];
