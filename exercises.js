// type: "weight" = weight x reps, "body" = reps only, "time" = seconds
const EXERCISES = [
  ['goblet-squat', 'Goblet squat', 'Legs', 'weight', 'Hold one dumbbell at your chest. Sit down between your hips and keep your heels flat.'],
  ['leg-press', 'Leg press', 'Legs', 'weight', 'Feet shoulder width. Lower until your knees are about 90°, and don’t lock them at the top.'],
  ['back-squat', 'Barbell squat', 'Legs', 'weight', 'Bar on your upper back. Brace, sit down, then drive up. Use a rack with safety bars.'],
  ['rdl', 'Dumbbell Romanian deadlift', 'Legs', 'weight', 'Soft knees, push your hips back, flat back. Stop when you feel your hamstrings stretch.'],
  ['deadlift', 'Barbell deadlift', 'Legs', 'weight', 'Bar over mid-foot, flat back. Push the floor away and keep the bar close.'],
  ['leg-curl', 'Leg curl machine', 'Legs', 'weight', 'Line your knees up with the pivot. Curl smoothly and lower slowly.'],
  ['leg-extension', 'Leg extension machine', 'Legs', 'weight', 'Line your knees up with the pivot. Pause at the top and lower slowly.'],
  ['lunge', 'Dumbbell lunge', 'Legs', 'weight', 'Long step, back knee toward the floor. Count the reps for each leg.'],
  ['calf-raise', 'Calf raise', 'Legs', 'weight', 'Go all the way up, pause, then lower until you feel a stretch.'],
  ['chest-press', 'Chest press machine', 'Chest', 'weight', 'Set the seat so the handles are at mid-chest. Shoulder blades back against the pad.'],
  ['db-bench', 'Dumbbell bench press', 'Chest', 'weight', 'Lower to the sides of your chest, elbows slightly tucked, then press up. Log one dumbbell’s weight.'],
  ['bench', 'Barbell bench press', 'Chest', 'weight', 'Feet planted, lower to mid-chest, press up. Use a spotter or safety bars.'],
  ['push-up', 'Push-up', 'Chest', 'body', 'Straight line from head to heels. Put your hands on a bench to make it easier.'],
  ['lat-pulldown', 'Lat pulldown', 'Back', 'weight', 'Pull the bar to your upper chest, leading with your elbows. Don’t lean way back.'],
  ['cable-row', 'Seated cable row', 'Back', 'weight', 'Sit tall, pull to your belly, squeeze your shoulder blades, return slowly.'],
  ['db-row', 'One-arm dumbbell row', 'Back', 'weight', 'One hand on a bench, flat back. Pull toward your hip. Count the reps for each arm.'],
  ['pull-up', 'Pull-up', 'Back', 'body', 'Start from a hang and pull your chest toward the bar. Lower under control.'],
  ['shoulder-press', 'Dumbbell shoulder press', 'Shoulders', 'weight', 'Start at ear height and press overhead without arching your back. Log one dumbbell’s weight.'],
  ['lateral-raise', 'Lateral raise', 'Shoulders', 'weight', 'Go light. Lift out to shoulder height with a slight bend in your elbows.'],
  ['bicep-curl', 'Dumbbell curl', 'Arms', 'weight', 'Keep your elbows by your sides. No swinging. Log one dumbbell’s weight.'],
  ['tricep-pushdown', 'Triceps pushdown', 'Arms', 'weight', 'Elbows pinned to your sides, push down until your arms are straight.'],
  ['plank', 'Plank', 'Core', 'time', 'Forearms down, squeeze your glutes, and don’t let your hips sag. Keep breathing.'],
  ['dead-bug', 'Dead bug', 'Core', 'body', 'Lower back pressed into the floor. Extend the opposite arm and leg slowly.'],
  ['cable-crunch', 'Cable crunch', 'Core', 'weight', 'Kneel, then curl your ribs toward your hips. Hips stay still.'],
].map(([id, name, group, type, tip]) => ({ id, name, group, type, tip }));

// [exercise, sets, lowest reps, highest reps]
const STARTER_ROUTINES = [
  ['Full body A', [['goblet-squat', 3, 8, 12], ['chest-press', 3, 8, 12], ['cable-row', 3, 8, 12], ['leg-curl', 3, 8, 12], ['bicep-curl', 2, 8, 12], ['plank', 3, 20, 40]]],
  ['Full body B', [['leg-press', 3, 8, 12], ['shoulder-press', 3, 8, 12], ['lat-pulldown', 3, 8, 12], ['rdl', 3, 8, 12], ['tricep-pushdown', 2, 8, 12], ['dead-bug', 3, 8, 12]]],
];
