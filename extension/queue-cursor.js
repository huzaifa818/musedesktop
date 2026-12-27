"use strict";
(function (root) {
  function readCursor(epoch, id) {
    return {
      epoch: typeof epoch === "string" ? epoch : "",
      id: Number.isSafeInteger(id) && id >= 0 ? id : 0,
    };
  }

  function since(cursor) {
    return cursor.epoch ? cursor.id : 0;
  }

  function needsReset(queue, previous) {
    return Boolean(
      queue?.truncated ||
        (previous?.epoch &&
          typeof queue?.queueEpoch === "string" &&
          queue.queueEpoch &&
          queue.queueEpoch !== previous.epoch),
    );
  }

  function reconcile(queue, previous = {}, { notifyOnFirst = false } = {}) {
    const messages = Array.isArray(queue?.messages) ? queue.messages : [];
    const epoch =
      typeof queue?.queueEpoch === "string" && queue.queueEpoch
        ? queue.queueEpoch
        : previous.epoch || "legacy";
    const firstRun = !previous.epoch;
    const restarted = !firstRun && epoch !== previous.epoch;
    const previousId =
      Number.isSafeInteger(previous.id) && previous.id >= 0
        ? previous.id
        : 0;
    const fresh = firstRun && !notifyOnFirst
      ? []
      : messages.filter(
          (message) =>
            message &&
            message.from === "huzaifa" &&
            Number.isSafeInteger(message.id) &&
            message.id > 0 &&
            (restarted || message.id > previousId),
        );
    const latestId = Number.isSafeInteger(queue?.latestId)
      ? Math.max(0, queue.latestId)
      : 0;
    const messageCursor = messages.reduce(
      (max, message) =>
        Number.isSafeInteger(message?.id) ? Math.max(max, message.id) : max,
      0,
    );
    const responseCursor = Number.isSafeInteger(queue?.cursor)
      ? Math.max(0, queue.cursor)
      : 0;
    return {
      firstRun,
      restarted,
      fresh,
      cursor: {
        epoch,
        id: Math.max(latestId, messageCursor, responseCursor),
      },
    };
  }

  const api = { readCursor, since, needsReset, reconcile };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.MuseDesktopQueueCursor = api;
})(globalThis);
