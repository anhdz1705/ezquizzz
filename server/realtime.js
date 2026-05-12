const teacherRequestClients = new Set();

function addTeacherRequestClient(res) {
    teacherRequestClients.add(res);
    return () => {
        teacherRequestClients.delete(res);
    };
}

function broadcastTeacherRequestsChanged(payload = {}) {
    const data = JSON.stringify({
        type: 'teacher_requests_changed',
        at: new Date().toISOString(),
        ...payload,
    });

    for (const client of teacherRequestClients) {
        try {
            client.write(`event: teacher_requests_changed\ndata: ${data}\n\n`);
        } catch {
            teacherRequestClients.delete(client);
        }
    }
}

module.exports = {
    addTeacherRequestClient,
    broadcastTeacherRequestsChanged,
};
