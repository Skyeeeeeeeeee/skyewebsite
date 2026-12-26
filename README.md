# Newbie Gains

A simple gym tracker for beginners. It's a web app you add to your phone's home screen, and it works offline.

- Log sets, reps and weight, with last time's numbers beside each set
- Rest timer that starts when you tick off a set
- Two beginner full body routines, plus your own
- Personal bests, progress chart and history
- More than one person per phone, in kg or lb
- Backup and restore to a file

Workouts are saved only on your phone.

## Run it on a computer

    python3 -m http.server 8000

Then open http://localhost:8000. There is nothing to install or build.

## Files

- `exercises.js`: the exercise list and starter routines (easiest place to make changes)
- `app.js`: how the app works
- `style.css`: colours and layout
- `sw.js`: makes it work offline
