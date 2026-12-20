# the5vs-voice

[![tests](https://github.com/mohamed-oda245/the5vs-voice/actions/workflows/tests.yml/badge.svg)](https://github.com/mohamed-oda245/the5vs-voice/actions/workflows/tests.yml)

A clinic receptionist that answers the phone in Egyptian Arabic. One HTML page, one token endpoint, no build step.

Live demo: https://the5vs-clinic-app.vercel.app/clinic/ (opens without a key; the page fetches its own short-lived token)

## What is in here

| Path | What it is |
| --- | --- |
| `clinic/index.html` | The whole receptionist: mic capture, Gemini Live session, 24 kHz audio playback, the clinic config and the system prompt |
| `api/token.js` | Vercel route that mints a single-use Gemini Live token so the API key never reaches the browser |
| `test/prompt.test.js` | Checks the prompt rules a caller depends on, for every clinic in the file |
| `test/page.test.js` | Checks a whole page, including pages that keep their rules in a separate block |
| `status.json` | The public status file, in Arabic, regenerated hourly from what has actually been verified |
| `index.html` | Says the old demo path moved, so an old link does not fail silently |

## The key stays on the server

`api/token.js` reads `GEMINI_API_KEY` from the environment and returns a token that works once, for the Live API only, on `v1beta`, for thirty minutes with a two minute connect window. If the variable is missing the route answers `501` with a hint instead of failing quietly.

The page asks for that token first, and that is the path the live demo uses. For local work it also accepts a key three other ways, in this order: `?key=` in the URL, a `key.txt` next to the page, or a key typed into the setup box, which is kept in `localStorage` on that device. Those three are for development. Do not commit `key.txt`, and do not put a key in a URL you share.

## Two clinics, one page

`CLINICS` in `clinic/index.html` holds one entry per clinic: name, doctor, hours, branches, services with prices, and policies. The system prompt is built from that entry, so adding a clinic is a config entry and not a second page. Today it carries a demo clinic and Smile Dent, and the demo prices are labelled as demo prices inside the prompt itself.

## What the prompt enforces

These are the rules the tests protect, and they are why the page is safe to put in front of a patient:

- Answer what was asked and nothing more. A price question gets the price, not the branch list.
- Never invent a number: no price, slot, branch, phone number, offer or policy. Anything not in the approved block becomes "the team will confirm" plus a callback number.
- No diagnosis, no medical advice, no "it will work", no talk of risks. That goes to the doctor by name.
- No staff member's name is ever given as the assistant's own.
- A cancellation or a reschedule never starts a new booking: take the name and number, say the team will call to confirm.
- If asked whether it is a robot, it says it is a machine assistant, in one sentence.

## Booking is a callback, not a calendar

The assistant takes a first name, a mobile number, a procedure, and a day and time, confirms all of it back by voice, and says the team will call to confirm the appointment. Nothing is written to a calendar and no message leaves the page. That is deliberate: the confirmation step is a person.

## Run the tests

```
npm test
```

Two suites, 23 prompt checks and 11 page checks, 34 in all, all passing as of 20 December 2026, and the workflow in `.github/workflows/tests.yml` runs both on every push. The suites read the page itself, so they catch a prompt edit that drops a rule a caller depends on. If a check fails, fix the prompt or argue that the check is wrong. Deleting the check to go green is the one thing the test README forbids.

## What this does not do

- It does not deploy itself. The live clinic page is served separately, and editing a file here does not change what a visitor hears until that is redeployed.
- It does not write bookings anywhere, send WhatsApp messages, or take payment.
- It does not keep a recording. The call audio goes to Gemini Live and back, and this code stores no copy of it.
- It is not a phone system. One page, one call at a time, in a browser tab.
