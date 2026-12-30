/* Subjects and exam dates. Edexcel dates checked against Pearson's final summer 2027 timetable on 30 Dec 2026. */
(function (root) {
  'use strict';
  const C = root.Crux = root.Crux || {};
  const p = (date, when, name, mins) => ({ date, when, name, mins });
  C.subjects = {
    maths: { code: 'M', name: 'Maths', board: 'Edexcel', papers: [p('2027-05-14', 'am', 'Paper 1 (no calculator)', 90), p('2027-05-27', 'am', 'Paper 2 (calculator)', 90), p('2027-06-14', 'am', 'Paper 3 (calculator)', 90)], past: 'https://qualifications.pearson.com/en/support/support-topics/exams/past-papers.html' },
    computing: { code: 'CS', name: 'Computer Science', board: 'Edexcel', papers: [p('2027-05-10', 'am', 'Paper 1', 90), p('2027-05-19', 'pm', 'Paper 2 (on a computer)', 120)] },
    biology: { code: 'B', name: 'Biology', board: 'AQA', papers: [p('2027-05-11', 'am', 'Paper 1', 105), p('2027-06-10', 'am', 'Paper 2', 105)] },
    physics: { code: 'P', name: 'Physics', board: 'AQA', papers: [p('2027-05-25', 'am', 'Paper 1', 105), p('2027-06-18', 'am', 'Paper 2', 105)] },
    literature: { code: 'EL', name: 'English Literature', board: 'AQA', papers: [p('2027-05-12', 'am', 'Paper 1', 105), p('2027-05-19', 'am', 'Paper 2', 135)] },
    chemistry: { code: 'C', name: 'Chemistry', board: 'AQA', papers: [p('2027-05-17', 'am', 'Paper 1', 105), p('2027-06-15', 'am', 'Paper 2', 105)] },
    language: { code: 'EN', name: 'English Language', board: 'AQA', papers: [p('2027-05-24', 'am', 'Paper 1', 105), p('2027-06-08', 'am', 'Paper 2', 105)] },
    history: { code: 'H', name: 'History', board: 'Edexcel', papers: [p('2027-05-20', 'am', 'Paper 1', 80), p('2027-05-28', 'am', 'Paper 2', 110), p('2027-06-09', 'pm', 'Paper 3', 90)] }
  };
  C.topics = [];      // in teaching order
  C.add = t => { C.topics.push(t); };
  C.find = {
    topic: id => C.topics.find(t => t.id === id),
    lesson: id => { for (const t of C.topics) for (const l of t.lessons) if (l.id === id) return Object.assign({ topic: t }, l); return null; },
    exam: id => { for (const t of C.topics) for (const e of t.exams) if (e.id === id) return Object.assign({ topic: t }, e); return null; },
    lastExam: subject => C.subjects[subject].papers[C.subjects[subject].papers.length - 1].date
  };
  if (typeof module !== 'undefined') module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
