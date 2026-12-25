/*
 * Orbit background runner (Capacitor Background Runner), iOS only. On Android this plugin reads `scheduleAt`
 * in the wrong time zone and drops the sound and buttons; Android plans its alerts without it. Runs in a small headless JS engine with
 * no access to the app's code, so the app hands it a precomputed plan of alerts ("savePlan") and
 * this file only schedules the ones that are coming up ("topUp", about twice a day).
 *
 * Keys in the runner's store:
 *   orbit.plan         JSON [{ id, title, body, at, sound, actionTypeId, extra }]
 *   orbit.runnerUntil  latest `at` already scheduled (ms); starts where the app's alerts end
 */

function readNumber(key) {
  var entry = CapacitorKV.get(key);
  var value = entry && entry.value ? Number(entry.value) : 0;
  return isFinite(value) ? value : 0;
}

addEventListener("savePlan", function (resolve, reject, args) {
  try {
    CapacitorKV.set("orbit.plan", JSON.stringify(args.plan || []));
    // The app has just scheduled everything up to `coveredUntil` itself.
    CapacitorKV.set("orbit.runnerUntil", String(args.coveredUntil || 0));
    resolve();
  } catch (error) {
    reject(error);
  }
});

addEventListener("topUp", function (resolve, reject) {
  try {
    var entry = CapacitorKV.get("orbit.plan");
    var plan = entry && entry.value ? JSON.parse(entry.value) : [];
    var until = readNumber("orbit.runnerUntil");
    var now = Date.now();
    var horizon = now + 3 * 86400000;
    var due = plan.filter(function (alert) {
      return alert.at > Math.max(until, now) && alert.at <= horizon;
    });

    if (due.length > 0) {
      CapacitorNotifications.schedule(
        due.map(function (alert) {
          return {
            id: alert.id,
            title: alert.title,
            body: alert.body,
            scheduleAt: new Date(alert.at),
            sound: alert.sound,
            actionTypeId: alert.actionTypeId,
            extra: alert.extra,
          };
        })
      );
      var latest = due.reduce(function (max, alert) {
        return alert.at > max ? alert.at : max;
      }, until);
      CapacitorKV.set("orbit.runnerUntil", String(latest));
    }
    resolve();
  } catch (error) {
    reject(error);
  }
});
