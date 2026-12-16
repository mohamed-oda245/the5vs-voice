#!/usr/bin/env node
// The page is one file with the agent's rules inside a template literal, so the
// rules cannot be unit-tested by calling the model. What can be tested is the
// prompt the page actually sends: that every rule a caller depends on is still in
// it, for every clinic in the file. A rule deleted by accident fails here instead
// of failing on a live call.
//
//   node test/prompt.test.js

const fs = require('fs');
const path = require('path');

const PAGE = path.join(__dirname, '..', 'clinic', 'index.html');
const html = fs.readFileSync(PAGE, 'utf8');

// Pull the two pieces the prompt is built from, without evaluating the page.
function extract() {
  const c1 = html.indexOf('const CLINICS');
  const e1 = html.indexOf('\n};', c1) + 3;
  const c2 = html.indexOf('function systemPrompt(c)');
  const ret = html.indexOf('return `', c2);
  const e2 = html.indexOf('\n}', ret) + 2;
  if (c1 < 0 || c2 < 0 || e2 < 0) throw new Error('could not find CLINICS or systemPrompt in clinic/index.html');
  const code = `${html.slice(c1, e1)}\n${html.slice(c2, e2)}\nreturn { CLINICS, systemPrompt };`;
  return new Function(code)();
}

const { CLINICS, systemPrompt } = extract();

let pass = 0;
let fail = 0;
const ok = (name, cond, detail) => {
  if (cond) {
    pass++;
    console.log(`PASS  ${name}`);
  } else {
    fail++;
    console.log(`FAIL  ${name}${detail ? ' -> ' + detail : ''}`);
  }
};

for (const [id, c] of Object.entries(CLINICS)) {
  const p = systemPrompt(c);
  const tag = `${id} (${c.nameAr})`;

  ok(`${tag}: the prompt carries the clinic, the doctor and the hours`,
    p.includes(c.nameAr) && p.includes(c.doctorAr) && p.includes(c.hours),
    'name, doctor or hours missing');

  ok(`${tag}: every service and branch is in the prompt`,
    c.services.every(([n]) => p.includes(n)) && c.branches.every((b) => p.includes(b)));

  ok(`${tag}: asked whether it is a robot, it must answer honestly`,
    /إنت روبوت/.test(p) && /مساعد آلي/.test(p) && /مش بشر/.test(p),
    'rule 14 missing or incomplete');

  ok(`${tag}: it must never claim to be a person or take a staff name`,
    /ممنوع تقول اسم موظف/.test(p) && /متدّعيش إنك حد بالاسم/.test(p));

  ok(`${tag}: repair words are answered, and "مش فهمت" is forbidden`,
    /ألو/.test(p) && /مش سامعك/.test(p) && /ممنوع خالص تقول "مش فهمت"/.test(p),
    'rule 15 missing or incomplete');

  ok(`${tag}: a doctor availability question is answered with the hours, not a transfer`,
    /امتى موجود/.test(p) && /جاوب بمواعيد العمل/.test(p) && /متحولوش لفريق/.test(p),
    'rule 16 missing or incomplete');

  ok(`${tag}: a cancellation goes to the team, not into a new booking`,
    /يلغي أو يأجل/.test(p) && /متبدأش حجز جديد/.test(p),
    'rule 17 missing or incomplete');

  ok(`${tag}: it still may not invent a price, a slot or a policy`,
    /ممنوع تخترع/.test(p));

  ok(`${tag}: the opening stays one short line with no tech explanation`,
    /من غير شرح إنك ذكاء اصطناعي/.test(p) && /جملة واحدة قصيرة/.test(p));

  ok(`${tag}: no person's name appears as the assistant's name`,
    !/ياسمين/.test(p) && !/اسمي "?(ياسمين|Yasmine)/i.test(p));
}

// The page must send this prompt, and the file must not carry a staff name at all.
ok('the page sends systemPrompt(clinic) as the system instruction',
  /systemInstruction: \{ parts: \[\{ text: systemPrompt\(clinic\) \}\] \}/.test(html));
ok('clinic/index.html carries no staff name anywhere',
  !/ياسمين|Yasmine/.test(html));
const otherPage = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
ok('index.html carries no staff name anywhere', !/ياسمين|Yasmine/.test(otherPage));

console.log(`\n${pass} checks pass, ${fail} fail, ${pass + fail} total`);
process.exit(fail === 0 ? 0 : 1);
