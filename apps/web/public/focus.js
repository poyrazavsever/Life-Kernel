// One decision for both views. A delayed review and a scored retry keep their original room.
export function focusPlan({ goals, rooms, week, date, focus }, selected) {
  const skills = rooms.flatMap(room => room.stages.map(s => ({ ...s, room })));
  const scope = skills.filter(s => !selected || s.room.goalPath === selected);
  const due = scope.filter(s => s.due && s.due <= date).sort((a,b) => a.due.localeCompare(b.due))[0];
  const lastFirst = (a,b) => (b.latest?.date ?? "").localeCompare(a.latest?.date ?? "");
  const retry = scope.filter(s => s.status === "open" && s.latest?.score != null).sort(lastFirst)[0];
  const active = week?.actions?.filter(a => !selected || a.goalPath === selected) ?? [];
  const action = active.find(a => a.minutes > a.actualMinutes) ?? active[0];
  const priority = due ?? retry;
  const target = selected || (priority ? priority.room.goalPath : action?.goalPath);
  const goal = target ? goals.find(g => g.path === target) : priority || action ? undefined : goals[0];
  const linked = rooms.filter(r => goal ? r.goalPath === goal.path || (r.path === action?.roomPath && action.goalPath === goal.path) : !r.goalPath);
  const included = new Set(linked);
  const stages = skills.filter(s => included.has(s.room));
  const task = action?.goalPath === goal?.path ? action : undefined;
  const step = priority ?? stages.find(s => s.id === task?.id && (!task?.roomPath || task.roomPath === s.room.path)) ?? stages.find(s => s.lesson === "pending" && (!task || task.roomPath === s.room.path));
  const room = step?.room ?? linked.find(r => r.path === task?.roomPath) ?? (task ? undefined : linked[0]);
  const evidence = stages.filter(s => s.latest).sort(lastFirst)[0];
  const reviews = skills.filter(s => s.due).sort((a,b) => a.due.localeCompare(b.due));
  const empty = !goals.length && !rooms.length && !task && !focus && !week?.outcome;
  return { goals, rooms, goal, step, room, task, stages, skills, evidence, reviews, week, date, focus, empty,
    mode: empty ? "start" : due ? "review" : retry ? "retry" : room ? "continue" : task ? "plan" : "discuss",
    retained: skills.filter(s => s.status === "retained").length };
}
