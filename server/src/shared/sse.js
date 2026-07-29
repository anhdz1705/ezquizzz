const channels = new Map();

function prepareStream(res) {
    res.status(200);
    res.set({
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
    });
    res.flushHeaders?.();
}

function writeEvent(res, event, data) {
    if (res.writableEnded || res.destroyed) return false;
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
    return true;
}

function subscribe(channel, res) {
    if (!channels.has(channel)) channels.set(channel, new Set());
    channels.get(channel).add(res);
    return () => {
        const subscribers = channels.get(channel);
        subscribers?.delete(res);
        if (subscribers?.size === 0) channels.delete(channel);
    };
}

function publish(channel, event, data) {
    const subscribers = channels.get(channel);
    if (!subscribers) return;
    for (const res of subscribers) {
        if (!writeEvent(res, event, data)) subscribers.delete(res);
    }
    if (subscribers.size === 0) channels.delete(channel);
}

function keepAlive(res, intervalMs = 20000) {
    const timer = setInterval(() => {
        if (res.writableEnded || res.destroyed) {
            clearInterval(timer);
            return;
        }
        res.write(': keep-alive\n\n');
    }, intervalMs);
    timer.unref?.();
    return () => clearInterval(timer);
}

module.exports = {
    keepAlive,
    prepareStream,
    publish,
    subscribe,
    writeEvent,
};
