#!/usr/bin/env node
// Page-level contract for a voice-receptionist page.
//
// The clinic template keeps its rules inside the system prompt; the deployed Negm
// page keeps some of them in a separate rules block. A check that only reads the
// prompt therefore reports the deployed page as broken when it is not. This suite
// reads the whole page and asks one question per situation a caller puts to it:
// does the page carry an answer for this, and does it forbid the wrong answer?
//
//   node test/page.test.js                          # the template
//   node test/page.test.js path/to/negm/index.html  # any page of this family

const fs = require('fs');
const path = require('path');

const targets = process.argv.slice(2);
if (!targets.length) targets.push(path.join(__dirname, '..', 'clinic', 'index.html'));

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

// What the page says, in the words it uses. A rule may live in the prompt or in a
// rules block, so every check reads the whole file.
const any = (text, res) => res.some((re) => re.test(text));

for (const target of targets) {
  const html = fs.readFileSync(target, 'utf8');
  const tag = path.basename(path.dirname(target)) + '/' + path.basename(target);

  ok(`${tag}: it is a Live page that sends a system prompt`,
    /function systemPrompt\(/.test(html) && /systemInstruction:\s*\{\s*parts:\s*\[\{\s*text:\s*systemPrompt\(/.test(html));

  ok(`${tag}: asked whether it is a robot, it must answer honestly`,
    any(html, [/روبوت|are you a robot/i]) && any(html, [/مساعد آلي/, /استقبال صوتي/]),
    'no robot question, or no honest answer for it');

  ok(`${tag}: "ألو" and "مش سامعك" are answered, and "مش فهمت" is forbidden`,
    any(html, [/ألو/]) && any(html, [/مش سامعك|مش سامعة/]) && any(html, [/ممنوع[^\n]*مش فهمت/, /ممنوع "مش فهمت"/]),
    'a repair word or the ban on "مش فهمت" is missing');

  ok(`${tag}: a question about the doctor's hours is answered before anything else`,
    any(html, [/مواعيد/]) && any(html, [/الدكتور موجود امتى|مواعيد العمل|جاوب على السؤال/]),
    'no rule that answers the hours question first');

  ok(`${tag}: a cancellation goes to the team and never starts a new booking`,
    any(html, [/إلغاء|يلغي/]) && any(html, [/ممنوع تبدأ حجز|متبدأش حجز|هيتواصل|هتتصل/]),
    'no cancellation route, or no ban on starting a new booking');

  ok(`${tag}: it may not invent a price, a slot or a statistic`,
    any(html, [/ممنوع تخترع/, /متعرفش غير/, /مش موجود/]),
    'no rule against invented numbers');

  // The only allowed mention of the clinic receptionist's name is the disclaimer that
  // says the agent is not her. Anywhere else it is the agent being given her name.
  const mentions = [...html.matchAll(/ياسمين|Yasmine/g)].map((m) => html.slice(Math.max(0, m.index - 80), m.index + 20));
  const badMentions = mentions.filter((ctx) => !/بديل|مش رقم|not a replacement/i.test(ctx));
  ok(`${tag}: the agent is never given a staff member's name`,
    badMentions.length === 0 && !any(html, [/(اسمك|انت|أنت)\s*"?(ياسمين|Yasmine)/i]),
    badMentions.length ? 'a name outside the disclaimer: ' + badMentions[0].replace(/\s+/g, ' ').slice(-60) : 'the agent is named as a person');

  // A page with a clinic object must also carry that clinic's own data in the prompt.
  if (/const CLINICS\s*=/.test(html)) {
    const c1 = html.indexOf('const CLINICS');
    const e1 = html.indexOf('\n};', c1) + 3;
    const c2 = html.indexOf('function systemPrompt(c)');
    const ret = html.indexOf('return `', c2);
    const e2 = html.indexOf('\n}', ret) + 2;
    const { CLINICS, systemPrompt } = new Function(`${html.slice(c1, e1)}\n${html.slice(c2, e2)}\nreturn { CLINICS, systemPrompt };`)();
    for (const [id, c] of Object.entries(CLINICS)) {
      const p = systemPrompt(c);
      ok(`${tag} ${id}: the prompt carries the clinic, the doctor and the hours`,
        p.includes(c.nameAr) && p.includes(c.doctorAr) && p.includes(c.hours));
      ok(`${tag} ${id}: every service and branch is in the prompt`,
        c.services.every(([n]) => p.includes(n)) && c.branches.every((b) => p.includes(b)));
    }
  }
}

console.log(`\n${pass} checks pass, ${fail} fail, ${pass + fail} total`);
process.exit(fail === 0 ? 0 : 1);
