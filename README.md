# Porua (পড়ুয়া)

An interactive learning platform for Bangladeshi students, Class 1 to 12, built around the NCTB textbooks. Bangla and English, phones first, works offline once opened.

**What students get**

- **Only their own class and version.** Class, version (Bangla, English, madrasa, vocational) and, from Class 9, group are chosen at the start. The class is then locked for the year; the version can be changed. Each subject shows this year's book and one earlier edition.
- **Interactive lessons:** each subject is a path of chapters, and each chapter a short journey. One idea at a time: a short explanation, a picture (a flow, cycle, comparison, timeline, worked sum, formula), an everyday example, the mistake many make and one line to remember. Tap a word for its meaning, listen, fill the gap, turn 3D models (60 ready-made ones, up to four per chapter), sort, match, then a final check.
- **Living book pages:** buttons sit on the pictures and paragraphs of the real page: a question, a 3D model, a word, an experiment.
- **Mock tests:** any mix of chapters, timer, written questions with model answers, results by chapter. Taking the same test again brings questions the student has not seen. Only when a chapter runs out do the oldest ones return, in a new order, and the app says so.
- **Things to try in every lesson:** choices with consequences, sliders joined by a formula, find-them-all, guess the number. They are plain lesson data, so new lessons need no programming.
- **Questions that adapt:** about 25 per chapter in three levels, missed ones come back first and turn into flashcards. Maths questions are made by code and never run out.
- **Game rooms by class:** 3D blocks, a globe, balloons, a market, equations, projectiles and more, made harder class by class. Lower classes are always open. 1,000 points from correct answers open the next class's room.
- **Class ranking:** the top 10 and the student's own place, with a button for the top 100. This week, this year, own district, and optional courses. Students see only their own class, under made-up names.
- **Nine optional courses that never run out:** drawing, handwriting, tunes and beats, code art, robot puzzles, sudoku, hidden patterns, abacus, and listen and spell. The phone makes each level from its number, so level 200 is as ready as level 1. Difficulty follows the class. Open to everyone; a guardian's permission can be required from the admin panel.
- **Daily challenge, badges and animal avatars.**
- **Reading aloud:** lessons are silent until the student taps **Listen**. Lessons that have a recording are read by a natural Google voice (see step 4). The rest, and everything else in Bangla, is read by Porua's own voice, made on the phone itself, so it sounds the same everywhere. The student downloads it once (about 33 MB), then it works without internet. Six men's voices from Bangladesh, normal and slow. Numbers, dates, units, formulas and English words are read as Bangla words, and 60,000 words follow Google's Bangla pronunciation dictionary. A word that is still said wrongly can be corrected in the admin panel under “Site”. English is read by the phone's own English voice. What the voice is made of: [voice/README.md](voice/README.md).
- **A record of the whole year:** login with a guardian's email and the student's own PIN, progress on any phone, several students on one phone, a yearly report, a kantha quilt that grows by a patch a day.
- **Lesson news:** the Learn page shows whether lessons are being written, and `#/status` shows everything: what is being written, time left, problems and how to fix them, and every book in every class. Students can ask to be told when a subject's first lesson arrives.
- **My Books:** add any PDF, or write a book with text, pictures and questions.

## Set up once

### 1. Put it online (GitHub, free)

1. Create a **public** repository named `porua` and push everything here, including the hidden `.github` folder, to the `main` branch.
2. **Settings > Pages > Source: GitHub Actions**.
3. **Settings > Actions > General > Workflow permissions: Read and write**.
4. **Actions > Publish site > Run workflow**. Your site: `https://YOURNAME.github.io/porua/`.

**See how it is going at any time:** `https://YOURNAME.github.io/porua/#/status`. It needs no login and no Cloudflare. It says whether the robot is running, how many books have today's chapter, what went wrong, and which button fixes it. A list at the bottom shows which setup steps are still to do.

### 2. Let it write lessons and tests (Gemma 4 and Gemini, free key)

1. Get a key at https://aistudio.google.com/apikey.
2. **Settings > Secrets and variables > Actions > New repository secret**: `GEMINI_API_KEY`.
3. **Actions > Autopilot > Run workflow** to start now. After that it runs four times a day.

**One free key is enough.** Two more secrets are possible but not needed, and each has its own job:

| Secret | When it is used |
| --- | --- |
| `GEMINI_API_KEY` | Always first. Free, until today's share is used up. |
| `GEMINI_API_KEY_PAID`, `GEMINI_API_KEY_PAID_2`, `GEMINI_API_KEY_PAID_3`, `GEMINI_API_KEY_PAID_4` | Optional, from projects with billing. They all work at the same time, next to the free key. One that reaches its limit at Google drops out, the others go on, and it is tried again every half hour. When all have stopped, the free Gemma writes. |
| `GEMINI_API_KEY_BACKUP` | Optional. Only when Google refuses the first key, for example because it was deleted. |

Several free keys do not give more: Google counts per project, not per key. Collecting free projects or accounts to get round the limits is against section 2(d) of the [Google APIs terms](https://developers.google.com/terms), and Google restricts projects for it. That is why the robot does not change keys when a limit is reached.

*Setting up paid keys:* in Google AI Studio press **Set up billing** next to the project, make a key in it and add it as a GitHub secret with one of the names above. **Porua does not count what the keys cost.** Set a monthly limit for each project on the **Spend** page of AI Studio; that limit is what stops a key. The keys write lessons and record the teacher's voice, each key a lesson of its own. Nothing is asked about billing beforehand. If Google itself answers that a key is on the free tier, it is left out from then on. The switch **Use the paid keys** and how each key is doing are in the admin panel under **Lesson plan**.

### 3. Login, ranking, tutor and admin panel (Cloudflare and Gmail, free)

1. **Cloudflare:** create a free account and open **Workers & Pages** once, so it gives you a `workers.dev` address. Create an API token from the **Edit Cloudflare Workers** template.
2. **Gmail:** make a new Gmail address just for Porua, not your own, because students' families will see it. Turn on **2-Step Verification** for it at https://myaccount.google.com/security, then create an app password at https://myaccount.google.com/apppasswords. You get 16 letters. That is not the account's normal password, and you can cancel it any time.
3. **GitHub token for the admin panel:** Settings (your own, not the repository's) > Developer settings > Fine-grained tokens. Choose only this repository, with **Actions: read and write** and **Contents: read and write**.
4. Add these repository secrets:

| Secret | What it is |
| --- | --- |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | From Cloudflare |
| `GMAIL_USER` | The new Gmail address |
| `GMAIL_APP_PASSWORD` | The 16-letter app password |
| `ADMIN_EMAILS` | Your email. Several, separated by commas |
| `ADMIN_GH_TOKEN` | The GitHub token from step 3 |

5. **Actions > Set up Worker > Run workflow**. It connects itself to the site. Run it again whenever you change one of these secrets.

Your admin panel is at `https://YOURNAME.github.io/porua/#/admin`. Log in with your admin email and a 6-digit PIN. The first time, choose **First time here, or forgot PIN**: a code goes to that email, and then you choose the PIN. Only addresses in `ADMIN_EMAILS` can do this. You can change the PIN at the bottom of the panel, which logs out every other device.

### 4. Videos on YouTube (free, optional)

As soon as a lesson has the teacher's recording it can be watched as a video inside the app, with pictures and 3D. That needs no setup. Until then the app says that the video is on its way; the phone's own voices are never used for videos. With the steps below the robot also records those videos and uploads them to your channel, four times a day, without any work from you.

1. At https://console.cloud.google.com make a project, open **APIs & Services > Library**, find **YouTube Data API v3** and press **Enable**.
2. Open **Google Auth Platform** (the consent screen). Choose **External**, give the app a name and your email, and then under **Audience** press **Publish app** so that it says **In production**. If it stays on "Testing", the key below stops working after 7 days.
3. Under **Clients** create one of the type **Web application**. As **Authorised redirect URI** add exactly `https://developers.google.com/oauthplayground`. Keep the client ID and the client secret open.
4. Open https://developers.google.com/oauthplayground. Press the gear, tick **Use your own OAuth credentials** and paste the ID and secret. In the box on the left write `https://www.googleapis.com/auth/youtube`, press **Authorise APIs**, and choose the account and channel. Google warns that the app is not verified. It is your own app, so choose **Advanced** and go on. Then press **Exchange authorisation code for tokens** and copy the **Refresh token**.
5. In your GitHub repository, under **Settings > Secrets and variables > Actions**, add three secrets: `YT_CLIENT_ID`, `YT_CLIENT_SECRET` and `YT_REFRESH_TOKEN`. Never put them in a file or send them to anybody: whoever has them can manage your channel. You can take the permission back at https://myaccount.google.com/permissions.
6. In the admin panel press **Make voices and videos now** (Videos) or **Make and upload videos** (Today). The first video arrives on your channel as **private**: Google does that with every new project until it has checked it. Ask for the check with the form at https://support.google.com/youtube/contact/yt_api_form and describe it as "uploads my own educational videos to my own channel". Until then the robot tries one video a week. As soon as one stays public, it uploads all the others by itself.

The videos are 2560 x 1440 (1440p). Set `VIDEO_HEIGHT` in `.github/workflows/autopilot.yml` for another size.

What it uploads: lessons with 85 marks or more, up to 80 a day (you can choose 5 to 80), one playlist for each book. Every description says that AI made the video and the voice. Videos for Class 1 to 7 are marked as made for children, which YouTube requires; that switches off comments there. When the robot improves a lesson by itself, its public video stays as it is and keeps its views. Only when you order a lesson to be written again is its video made again; the older one then becomes private, and its views stay with it.

**Where students watch:** as soon as a lesson's video is public on YouTube, **ভিডিওতে দেখো** on the lesson page plays it from your channel, in YouTube's own player. YouTube counts a view only when the viewer presses its play button, so the app never starts the video by itself. Until then, without internet, or where YouTube is blocked, the same lesson plays inside the app.

**The natural voice** is made by Google's Gemini speech models, free with the `GEMINI_API_KEY` you already have. The robot speaks each good lesson (75 marks or more) once, keeps it as a sound file (about 3 MB for a lesson) in the releases `voices-1`, `voices-2` and so on of this repository, from where the Worker hands it to the app (without a Worker it goes to `data/said/`, which has room for about 180 lessons), and uses it in three places: the video inside the app, the **Listen** button, and the YouTube video. This works without YouTube too. Until a lesson has its recording, the app reads with its own voice, and YouTube waits. When a lesson is written again, it is spoken again.

**Two speakers, the same voices.** Google's speech model sounds best, but its free share is small: people report 10 requests a day for each of the two models. One video needs one request. When that is used up, Google's Live model goes on. It has the same voices, and Google lists no daily number of requests for it on the free tier (checked in December 2026). Because it is made for conversation, the robot compares what it said with the script and repeats or splits what does not match. Voices you made yourself in AI Studio work only with the speech model.

**When:** next to the lesson writer. As soon as a lesson is finished and saved it gets its voice (75 marks or more), then its video, which goes to YouTube (85 marks or more, or the better of two rewrites; the number can be changed). One machine makes voices, three make films side by side, one uploads. Finished films wait in the release `films` of this repository until YouTube takes them, so YouTube's daily limit never stops the work. The admin panel shows under **Videos > Voices for lessons and videos** what is being spoken or filmed right now and the last problem. The recordings may take 600 MB of the site, enough for about 450 lessons; books that no longer fit come through the Worker.

**It teaches instead of reading.** Before a lesson is spoken, Gemini writes what a teacher would say while each picture or sentence is on the screen: a greeting, a question, "look here", a word of praise (`tools/talk.mjs`). A line is used only if it keeps the same numbers and language, does not give away a quiz answer and is about as long as the text; otherwise the text on the screen is spoken as it is. These checks do not catch every possible slip, so listen to some videos yourself. What was said is kept beside each recording as a `.json` file.

**The robot chooses the voices itself.** On its first run six Google voices, those from Bangladesh first if there are any, read the same sentences. A Gemini model that can listen gives marks for how natural, Bangladeshi, clear and teacher-like they sound. The one with the best marks speaks in all lessons and videos. The samples and marks are in the admin panel under **Lesson plan > Voices for lessons and videos**, where you can choose others. Lessons already spoken by another voice are done again after all the others. Write `own` for the app's own voice.

**A real person's voice** needs that person's agreement. Google asks for two recordings by the same adult: 10 to 30 seconds of clean speech, and the consent sentence in one of its languages (English, and Bangla in its Indian form). Make the voice in Google AI Studio (Voice Replication), then write its number, which starts with `voice_`, in the same field. Recordings from Common Voice cannot be used for this: their speakers gave them for speech technology in general, their identity must not be looked up, and so nobody can ask them for the consent sentence. Do not put the recordings into this repository, because it is public.

To make the files on your own computer (Chrome and ffmpeg needed): `npm install --prefix tools --no-save puppeteer-core@26`, then `node tools/make-videos.mjs --file BOOK:CHAPTER films`. With `GEMINI_API_KEY` set, a voice may follow: `... films Kore`.

**Why not NotebookLM or Google Vids?** Neither can make videos for a program. Google's NotebookLM API creates notebooks and adds sources but not Video Overviews, and Google Vids has no API for making videos (checked in December 2026). The unofficial tools need the login cookies of your whole Google account, so they are not used here. If Google opens an official way, it can be added.

## Keep your computer and GitHub in step

The robot saves new lessons on GitHub several times a day, so your folder is always a little behind. `sync.sh` (Windows: `sync.cmd`) handles that: it takes in what the robot wrote, then sends your changes. For lessons, tests, book lists and admin panel settings, GitHub's copy always wins, so nothing the robot made is lost.

**Once, if you do not have a connected folder yet.** Install Git from https://git-scm.com, make an empty public repository named `porua` on GitHub, unzip `porua.zip`, open a terminal in that `porua` folder and run:

```
git init -b main
git remote add origin https://github.com/YOURNAME/porua.git
sh sync.sh
```

On Windows run `.\sync.cmd` instead of the last line. If the project is on GitHub already, do not do this. Get a connected copy instead: `git clone https://github.com/YOURNAME/porua.git`

**Every time you changed something:** run `sh sync.sh`, or double-click `sync.cmd` on Windows.

**When you get a new version:** download `porua-update.zip` (not the full `porua.zip`) and do not unzip it yourself.

- Mac or Linux: `sh sync.sh ~/Downloads/porua-update.zip`
- Windows: drop the zip on `sync.cmd`

The update has all the code and the hidden `.github` folder, but none of your lessons, books or settings, so it cannot overwrite them. If your folder is older and has no `sync.sh` yet, unpack the update into it once with `tar -xf ~/Downloads/porua-update.zip` (Mac and Windows 10 or later).

Do not drag a new version over the folder in Finder: a Mac replaces whole folders, which would remove your lessons from the copy. If Git asks you to log in, choose the browser. Never send `.env` files or keys.

## Which language is used

**The app itself** follows the student's version: English version in English, every other version (Bangla, Madrasa, Vocational) in Bangla, with no switch. That includes the names of the parts in 3D models. Your own admin panel has a switch at the top.

**Lessons follow the book, not the version.** One rule, in `js/tongue.js`, for lessons, page quizzes and the tutor: English for English-version books and for English as a subject, Bangla for everything else. An English book is taught in English in every version, a Bangla book always in Bangla, and the 3D models inside a lesson speak the language of that lesson. A step written in the wrong language counts as a mistake and is written again before the lesson goes online. A question asked in English about a Bangla book is still answered in Bangla. In an English course, a student may ask in Bangla and gets a Bangla explanation with the English examples kept. If the model answers in the wrong language, the Worker has it rewritten before the student sees it. Lessons written earlier in the wrong language are written again, up to 12 in each run.

The tutor is in the book reader and inside every lesson, where it knows which step the student is on. After a wrong answer the student can ask for a hint or the reason.

## The admin panel

**Live view, at the top of Today.** It refreshes every 15 seconds: each book and chapter being written, its pages and step, how long it has taken, how much is left and when it should finish, what is next in line, and every prompt sent to the AI with the reply. The robot reports every 30 seconds on the branches `live-lessons` and `live-tests`. In a public repository anyone who looks there can read those prompts. They hold book text and instructions, never keys or anything about students.

**Where the books come from**, in the same live view, shows how many books each server delivered and the exact reason for any that failed. If not one book could be downloaded, the headline says so instead of "round finished".

**Test the tutor** sends four real questions through your Worker and shows each answer, how long it took, and the real error if something is wrong. **Your own instruction to the AI**, under Lesson plan, is added to every new lesson.

- **Today:** how many books got a chapter, what is running, and buttons to make lessons, make tests or look for new books right now.
- **Lesson plan:** which school year, classes and versions get lessons, new chapters per book in one run (5 unless you change it), AI models, pause. **Write every lesson again now** rewrites all lessons; students keep the old one until the new one is ready.
- **Statistics**: visitors, visits, lessons opened and finished, videos, tests, lessons many do not finish, questions often answered wrong, classes, hours, devices and countries. **Pause** and **Start** are at the top. Nothing of it is shown on the site. Only totals are kept (`worker/stats.js`): no names, no ids, no IP addresses. The device on which you open the admin panel is not counted.
- **Videos**: one row for each class, and a page for each class with its books and lessons. It shows where each video stands (on YouTube, made and waiting, waiting for its voice, written again first), views, what the machines are doing now, marks needed for a video, how many a day, book pictures in videos, and the teacher's voice.
- **Pictures from the book**: each new lesson gets a few pictures cut out of its own textbook (`tools/pics.mjs`), older lessons get theirs little by little. NCTB holds the rights to its books; the switch "Show pictures from the book in videos" keeps them out of the YouTube videos.
- **Books:** progress of every book and the quality mark of every lesson; hide a chapter, have it or the whole book written again, mark it as checked by a teacher, or add the YouTube link of a video of your own, which is then shown instead of the robot's.
- **Start, pause, resume:** the box at the top of Today and Lesson plan. Start looks for new books, compares them, and writes lessons. Pause ends the current run and stops lesson making until you press Resume.
- **A new school year:** the robot finds NCTB's new list by itself (or paste its address under Lesson plan). Each new book is compared with last year's page by page, without AI. A chapter that is the same keeps its lesson, voice, questions and YouTube video. Where only small places differ, one short question to Gemini decides whether the lesson still fits. Only chapters whose content changed get a new lesson. The new year's books come first; a book whose new edition is not out yet stays with its earlier one. Today shows what was kept and what has changed.
- **Start from the beginning** (Plan tab): type DELETE and press the button. The robot ends its current work, removes every lesson, question and voice recording, and writes everything again. Books, settings, students and points stay. Older YouTube videos stay public until the new video of the same chapter is up, then they become private. The same thing without the admin panel: on GitHub, Actions > Autopilot > Run workflow > `reset`.
- **Students:** search by class, district, school or phone; download the list; take someone out of the ranking; delete an account. **Test users** can look at every class and version and stay out of the ranking: add their email here and let them create an account with it in the usual way. Like every address it is kept only as a fingerprint.
- **Reports:** questions students say are wrong.
- **Site:** size of the ranking, what sign-up asks for, optional courses, a notice for everyone.

## What happens by itself, four times a day

1. **Looks for new books** on nctb.gov.bd. When 2027 books appear they replace that class's 2026 books. Classes that are not out yet keep last year's.
2. **Downloads each book** from the government drive (NCTB's "download link 2") first and Google Drive ("link 1") second. Google often answers "quota exceeded" around the new year, when the whole country downloads the same files. The links of 329 books are kept in `tools/known-books.json`, so this works even when nctb.gov.bd itself cannot be read. A book that fails is tried again 20 and 40 minutes later in the same run, and in every later run. At most two downloads at a time go to one server.
   **Copies the books**, at the same time as lessons are written, to your repository's Releases, compressed, so nobody waits for NCTB's servers. As many as fit (600 MB) are placed right inside the site; the rest come through the Worker.
3. **Writes up to five new chapters for every unfinished book in every run**, whether or not anybody opened the app. Every book gets its first before any book gets its second. Each lesson is made by two teachers:
   - **The first** (Gemini Flash-Lite) looks at the pages, up to 16 at once, and returns notes, lesson steps and questions in the same request. A page that brought nothing is read again.
   - **The computer marks it** out of 100: is every step clear and long enough to understand, are the sentences short, is there a picture, an everyday example, a common mistake, a line to remember, are sums solved line by line?
   - **The second** (the Gemini Flash model of your test list while its small share lasts, then Flash-Lite) gets the lesson with that list of weak spots, writes the weak steps again, chooses the 3D models and adds activities. A lesson still under 75 goes to it once more, and if it stays there it is written again in a later run.

   How they teach is written down in one file, `tools/teach.mjs`: the plan, an example of a weak and a good step, the way for each subject and age. Raise `TEACH` in `js/step.js` after improving it, and every older lesson is written again, ten at the start of each run and the rest after the new chapters. 3D models are never invented by the AI: it chooses from `js/kit.js`.

   When Flash-Lite's daily share is used up, or with **Fast writing** switched off in the admin panel, Gemma 4 writes everything from notes, which is several times slower.
   **Order:** the chapter that was started first goes first with all its requests, and a new one starts only when the line is short. So chapters finish one after another instead of all waiting for each other.
   **Nothing is left out:** a chapter of any length is taught to its last page. A long one is divided into parts of about 10 to 14 pages, which students can take one at a time. Gemini Decision, a free model that only chooses between given answers, then holds every sentence of the notes against the lesson. What is not taught becomes an extra step and is checked again, up to three times in smaller and smaller helpings; long lists must be taught item by item. Sentences that only describe the page ("this page has exercises") are not counted (`tools/facts.mjs`). It also answers every question without seeing the answer; sums go to the other Gemma, which works them out. Questions where they disagree are dropped.
   **Records:** `data/packs/<book>/log.json` keeps, for every chapter, the pages read, read again or unreadable, the parts, what the check added and what is still missing. Admin panel > Books shows it. It also shows the marks before and after the second teacher.
   Pages that only have to be read go up to 30 at once; a batch that comes back too short is read again 12 pages at a time. Gemma always gets small batches of 6 to 10 pages.

   Class 9 and 10 (SSC) share one set of books and lessons, and so do 11 and 12 (HSC). The same title in General and Madrasa is compared by its table of contents: when both match, the lesson and its tests are written once and both get them; when they differ, each book gets its own.

   What was read is kept between runs (GitHub's cache, not public), so a chapter is downloaded and read only once. When Flash-Lite's share for the day is used up, Gemma reads the pages too, a few at a time. If a chapter fails, the next one is tried the same day.
4. **Writes extra test questions and game material**, after the lessons, chapters with the fewest sets first. Gemini writes first; whenever it is busy or its share for the day is used up, Gemma writes as well. The source is the finished lesson, so no book is downloaded again, and a long chapter gets as many sets as it takes to be asked about from beginning to end. Other models check the answers.

   **When a run ends:** lessons stop after the time chosen in the admin panel (Lesson plan > Longest time for one run, 3 hours unless you change it), or earlier when everything is done. Test questions follow for at most an hour and a half. Every upload and download has a time limit, a server that stays silent is left alone for ten minutes, and what is unfinished when time is up is carried on by the next run. A run you start yourself first ends every older run that is still open; the daily run ends only those open for more than 5 hours 45 minutes.
5. **Publishes** the first lesson straight away and the rest about every 15 minutes, with a note on every lesson that AI wrote it. If a step fails it opens an issue in the repository, and GitHub emails you.

**Will the free quota be enough?** Developers report these free limits: Gemma 4 has 30 requests and 16,000 input tokens a minute and 14,400 requests a day for each model, Flash-Lite 15 requests a minute and 500 a day for each model, Gemini Decision 200 requests and 50,000 tokens a minute and 10,000 requests a day for each model. Google does not publish them and changes them, so check yours at aistudio.google.com/rate-limit. The limits belong to the whole Google project, not to one key.

How the robot stays inside them: every request goes through one queue that counts requests and tokens for each model, learns how many tokens Bangla really costs, and waits when Google says wait. A 503 means that Google's own servers are overloaded and has nothing to do with your key or limits. Then that model rests, first 20 seconds, then twice as long each time up to 10 minutes, one single request finds out whether it is back, and meanwhile the other Gemma or Flash-Lite writes. Test questions are written after the lessons, never at the same time, because both use Gemma. Only one lesson run works at a time: one you start yourself takes over from the daily one, and when it only covered some books the robot then carries on with the rest.

How long it takes: against a pretend Google server with these limits, a chapter took about 6 minutes and 176 were finished in 3 hours, by which time Flash-Lite's share for the whole day was used up. So expect up to about 180 lessons a day, not five for each of 300 books: choose one or two classes under Lesson plan to finish those first. This has not been measured with a real key; the live view and each chapter's record show the real times, split into Google's own time and waiting in line. A book has 8 to 40 chapters, so all classes together take many weeks; one class takes days.

GitHub pauses scheduled workflows in public repositories with no activity for 60 days and emails you first. The daily commits normally prevent that.

## Books

- **Save them to a folder on your computer:** `npm install --prefix tools`, then `node tools/mirror-books.mjs --folder "C:/NCTB"` (add `--class 5` for one class). Folders are sorted by year, class and stream.
- **Add a book NCTB does not supply, for everyone:** **Actions > Add a book**. Give a title, class and PDF link. Lessons are written for it from the next run.
- **For one student:** Books > My Books, in the app. That copy stays on their phone.

## Please know

- **Gemini and children.** Google's Gemini API terms ask for users of 18 or over and do not allow the API in apps aimed at, or likely to be used by, under-18s. That is why no student ever talks to Gemini here: it only prepares lessons, tests and games beforehand, under your account. I believe that is a different thing, but it is not legal advice. Read https://ai.google.dev/gemini-api/terms.
- **AI makes mistakes.** The second pass catches many wrong answers, not all. Lessons go live at once with a note saying AI wrote them. Mark a chapter as checked by a teacher in the admin panel and the note disappears.
- **3D models are simple and not to scale.** They are made by hand to explain one thing. They are not reconstructions of the book's photos.
- **Ranking.** Points are counted on the student's phone. The server locks the class and caps points at 2,000 a day, which limits cheating but cannot fully stop it. A student can leave the ranking at any time.
- **The class lock is per student profile.** A child can still make a new profile in another class, but starts there with no progress and no points.
- **Children's data.** Sign-up asks for a guardian's email and phone, division, district, upazila and school. Bangladesh's Personal Data Protection law has rules for this, including a guardian's verifiable consent for children. Porua is built towards that: the code goes to the guardian, the email says what is stored, and a student can change or delete everything. But you are the one responsible for the data. Please have someone who knows the law check your set-up before a public launch, and ask only for what you will use: each field can be made optional or switched off in the admin panel.
- **What is stored where.** Nickname, class, version, progress, points and sign-up details are in your own Cloudflare account. Email addresses are not stored by Porua, only a fingerprint that recognises the same address again. The Gmail address keeps a copy of each sent code in its Sent folder, so empty that now and then. Emails contain no student details. Drawings stay on the phone.
- **Guardian's email.** A child who controls the email address can approve things alone. No free method fully prevents that.
- **Robots.** Every account needs a working email, a small puzzle solved by the phone, and passes limits per address (4 students), per email and per day. That stops ordinary bots, not a determined person.
- **About 450 emails a day.** Gmail stops a normal address at 500 in 24 hours and then blocks it for up to a day, so Porua stops at 450. Only three things use one: opening a new account, a forgotten PIN, and choosing your admin PIN. Everyday login, yours included, is an email and a PIN, checked without any email. Five wrong PINs in a row mean a 15-minute wait, and ten need a new PIN by email. When the limit is reached, students can study that day without logging in. For more, use a paid Google Workspace address and raise `MAIL_CAP` in `worker/wrangler.toml`, or use a mail service: with `BREVO_API_KEY` and `MAIL_FROM` instead of the Gmail secrets, Porua sends through Brevo.
- **Tutor.** Runs on an open model. Cloudflare's free allowance is 10,000 neurons a day for the whole site, likely a few hundred questions.
- **Copyright.** NCTB owns its textbooks. Your repository will hold copies, so ask NCTB for permission before a public launch or any commercial use. Add privately published books (most Class 11-12 subjects) only with the publisher's permission. Porua is not an official NCTB app.

## Files

| Folder | What it holds |
| --- | --- |
| `js/`, `css/`, `index.html` | The app. No build step. |
| `data/` | Book list, lessons, tests, 3D models, drawings, settings |
| `tools/` | The robot and its tests |
| `worker/` | Accounts, email codes, ranking, admin, tutor, page quizzes, book delivery |

Try it on your computer: `python3 -m http.server`, then http://localhost:8000. Tests: `npm install --prefix tools && npm test --prefix tools`.

Included: PDF.js (Apache 2.0), three.js (MIT), Anek Bangla (OFL), each with its licence.
