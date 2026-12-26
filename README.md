# Swolemates

A gym tracker for Skye and Allan. It's a web app you add to your phone's home screen, and it works offline.

- Log sets, reps and weight, with last time's numbers beside each set
- Rest timer that starts when you tick off a set
- Finds your starting weights in the first two workouts, then tells you what to lift and when to go up
- Gym days, calendar reminders and a streak that rest days don't break
- A plain-English guide
- Two beginner full body routines, plus your own
- Personal bests, progress chart and history
- "WHO R U?" start screen, with a separate log for each of you, in kg or lb
- Your gym partner's face judging your rest breaks
- Backup and restore to a file

Workouts are saved only on your phone. So are the photos: they come from a private faces file you add in the app.
**Never commit the faces file or any photos here, because this repo is public.**

## Run it on a computer

    python3 -m http.server 8000

Then open http://localhost:8000. There is nothing to install or build.

## Files

- `exercises.js`: the exercise list and starter routines (easiest place to make changes)
- `plan.js`: starting weights, progression, streaks and the guide text
- `fun.js`: the jokes and faces (edit `LINES` to add your own)
- `app.js`: how the app works
- `style.css`: colours and layout
- `sw.js`: makes it work offline
